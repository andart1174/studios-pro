const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { getDomainProfile } = require('./scripts/seo_domain_profiles.cjs');

const viewers = [
  {
    id: 'stl',
    ref: 's3dviewer',
    titleEn: 'Free Online STL Viewer & Exporter | Studios-Pro',
    titleFr: 'Visualiseur STL gratuit en ligne & Export | Studios-Pro',
    descEn: 'Open, inspect, measure, slice and export STL 3D printing models online without downloads.',
    descFr: 'Ouvrez, inspectez, coupez et exportez des modèles 3D STL en ligne sans téléchargement.',
    h1En: 'Free Online STL Viewer & CAD Tool',
    h1Fr: 'Visualiseur STL Gratuit en Ligne & Outil CAO',
    featureEn: 'Measurement tools, clipping planes, color filters, and standalone HTML export.',
    featureFr: 'Outils de mesure, plans de coupe, filtres de couleur et export HTML autonome.'
  },
  {
    id: 'obj',
    ref: 's3dviewer',
    titleEn: 'Free Online OBJ Viewer & Exporter | Studios-Pro',
    titleFr: 'Visualiseur OBJ gratuit en ligne & Export | Studios-Pro',
    descEn: 'Inspect and measure OBJ 3D models directly in your web browser. Slice and export to interactive HTML.',
    descFr: 'Inspectez et mesurez des modèles 3D OBJ directement dans le browser. Coupez et exportez en HTML interactif.',
    h1En: 'Interactive OBJ File Viewer & CAD Tool',
    h1Fr: 'Visualiseur de Fichiers OBJ Interactif & Outil CAO',
    featureEn: 'Full material support, geometric measurement, clipping slice, and standalone HTML export.',
    featureFr: 'Support complet des matériaux, mesure géométrique, coupe de section et export HTML.'
  },
  {
    id: 'glb',
    ref: 's3dviewer',
    titleEn: 'Free Online GLB Viewer & Exporter | Studios-Pro',
    titleFr: 'Visualiseur GLB gratuit en ligne & Export | Studios-Pro',
    descEn: 'Instantly view binary GLB models in 3D. Verify textures, animation, measure coordinates, and slice.',
    descFr: 'Visualisez instantanément des modèles GLB en 3D. Vérifiez les textures, mesurez et coupez.',
    h1En: 'Online GLB Model Viewer & CAD Inspector',
    h1Fr: 'Visualiseur GLB en Ligne & Inspecteur CAO',
    featureEn: 'High-fidelity rendering, lighting controls, geometric measurements, and HTML export.',
    featureFr: 'Rendu haute fidélité, contrôle de l\'éclairage, mesures géométriques et export HTML.'
  },
  {
    id: 'gltf',
    ref: 's3dviewer',
    titleEn: 'Free Online GLTF Viewer & Exporter | Studios-Pro',
    titleFr: 'Visualiseur GLTF gratuit en ligne & Export | Studios-Pro',
    descEn: 'Drag and drop GLTF assets to view textures, analyze geometry, measure dimensions, and export.',
    descFr: 'Glissez-déposez des fichiers GLTF pour visualiser les textures, analyser la géométrie et exporter.',
    h1En: 'Free Online GLTF Viewer & CAD Tool',
    h1Fr: 'Visualiseur GLTF Gratuit en Ligne & Outil CAO',
    featureEn: 'Vibrant 3D lighting, measurement grids, axis clipping, and standalone HTML export.',
    featureFr: 'Éclairage 3D vibrant, grilles de mesure, coupe d\'axe et export HTML.'
  },
  {
    id: 'ply',
    ref: 's3dviewer',
    titleEn: 'Free Online PLY Viewer & Exporter | Studios-Pro',
    titleFr: 'Visualiseur PLY gratuit en ligne & Export | Studios-Pro',
    descEn: 'Open PLY polygon files, inspect vertex colors, measure point coordinates, and export.',
    descFr: 'Ouvrez des fichiers PLY, inspectez les couleurs de sommets, mesurez et exportez.',
    h1En: 'Online PLY File Viewer & CAD Tool',
    h1Fr: 'Visualiseur de Fichiers PLY en Ligne & Outil CAO',
    featureEn: 'Point cloud and mesh support, distance calculation, clipping, and interactive HTML export.',
    featureFr: 'Support nuage de points et maillage, calcul de distance, coupe et export HTML.'
  },
  {
    id: '3mf',
    ref: 's3dviewer',
    titleEn: 'Free Online 3MF Viewer & Exporter | Studios-Pro',
    titleFr: 'Visualiseur 3MF gratuit en ligne & Export | Studios-Pro',
    descEn: 'Inspect 3MF 3D manufacturing format files, check structural dimensions, and slice meshes.',
    descFr: 'Inspectez des fichiers 3MF, vérifiez les dimensions structurelles et coupez les maillages.',
    h1En: 'Online 3MF Viewer & 3D Print Inspector',
    h1Fr: 'Visualiseur 3MF en Ligne & Inspecteur 3D Print',
    featureEn: '3D print layout verification, millimeter measurements, slicing, and HTML export.',
    featureFr: 'Vérification de l\'impression 3D, mesures en millimètres, coupe de section et export HTML.'
  },
  {
    id: 'dxf',
    ref: 'dfx',
    titleEn: 'Free Online DXF CAD Viewer & Inspector | Studios-Pro',
    titleFr: 'Visualiseur DXF gratuit en ligne & Inspecteur | Studios-Pro',
    descEn: 'Open AutoCAD DXF vector layouts, inspect layer structures, and export as SVG/HTML.',
    descFr: 'Ouvrez des plans vectoriels DXF AutoCAD, inspectez les calques et exportez en SVG/HTML.',
    h1En: 'Online DXF File Viewer & CAD Blueprint Inspector',
    h1Fr: 'Visualiseur DXF en Ligne & Inspecteur de Plans CAO',
    featureEn: 'Multi-layer visibility toggles, scaling grids, precise vector parsing, and SVG export.',
    featureFr: 'Visibilité des calques, grilles d\'échelle, parsing vectoriel et export SVG.'
  },
  {
    id: 'svg',
    ref: 'vcnc',
    titleEn: 'Free Online SVG Vector Viewer & Editor | Studios-Pro',
    titleFr: 'Visualiseur SVG gratuit en ligne & Éditeur | Studios-Pro',
    descEn: 'Open SVG vector graphics, inspect paths, scale coordinates, and generate CNC toolpaths.',
    descFr: 'Ouvrez des fichiers vectoriels SVG, inspectez les tracés et générez des parcours CNC.',
    h1En: 'Online SVG Viewer & CNC Path Editor',
    h1Fr: 'Visualiseur SVG en Ligne & Parcours CNC',
    featureEn: 'Path inspection, scaling, vector editing, and direct CNC G-Code generation.',
    featureFr: 'Inspection de tracés, mise à l\'échelle, édition vectorielle et export G-Code CNC.'
  },
  {
    id: 'gcode',
    ref: 'vcnc',
    titleEn: 'Free Online G-Code Viewer & Simulation | Studios-Pro',
    titleFr: 'Visualiseur de G-Code gratuit en ligne & Sim | Studios-Pro',
    descEn: 'Visualize G-Code tools path, simulate CNC machine paths, and verify coordinates.',
    descFr: 'Visualisez les parcours d\'outils G-Code, simulez les trajectoires CNC et vérifiez.',
    h1En: 'Online G-Code Simulator & CNC Path Inspector',
    h1Fr: 'Simulateur G-Code en Ligne & Inspecteur de Parcours CNC',
    featureEn: 'Path visualizer, layer-by-layer simulation, coordinate display, and vector editing.',
    featureFr: 'Visualisation de parcours, simulation couche par couche et édition vectorielle.'
  }
];

const converters = [
  {
    id: 'png-to-svg',
    ref: 'vcnc',
    titleEn: 'Convert PNG to SVG Online for CNC | Studios-Pro',
    titleFr: 'Convertir PNG en SVG en ligne pour CNC | Studios-Pro',
    descEn: 'Free online image to vector converter. Extract paths from PNG to SVG for CNC routers and lasers.',
    descFr: 'Convertisseur image en vecteur gratuit. Extrayez des tracés de PNG vers SVG pour CNC et lasers.',
    h1En: 'Free PNG to SVG Vector Converter for CNC & Laser',
    h1Fr: 'Convertisseur PNG en SVG Gratuit pour CNC & Laser',
    featureEn: 'Instant vector extraction, adjustable thresholds, path smoothing, and G-code export.',
    featureFr: 'Extraction vectorielle instantanée, seuils ajustables, lissage et export G-code.'
  },
  {
    id: 'jpg-to-svg',
    ref: 'vcnc',
    titleEn: 'Convert JPG to SVG Online for CNC | Studios-Pro',
    titleFr: 'Convertir JPG en SVG en ligne pour CNC | Studios-Pro',
    descEn: 'Convert JPG images to clean SVG vector files for carving, laser engraving, and CNC routers.',
    descFr: 'Convertissez des images JPG en vecteurs SVG pour gravure laser et routeurs CNC.',
    h1En: 'Free JPG to SVG Vector Converter for Carving & Laser',
    h1Fr: 'Convertisseur JPG en SVG Gratuit pour Gravure & Laser',
    featureEn: 'High-contrast path extraction, custom vector output, scaling, and CNC compatibility.',
    featureFr: 'Extraction de tracés à haut contraste, sortie vectorielle sur mesure et compatibilité CNC.'
  },
  {
    id: 'dxf-to-svg',
    ref: 'vcnc',
    titleEn: 'Convert DXF to SVG Online Free | Studios-Pro',
    titleFr: 'Convertir DXF en SVG en ligne gratuit | Studios-Pro',
    descEn: 'Convert AutoCAD DXF layouts to SVG vectors online. Perfect for web design, laser engraving, and CNC.',
    descFr: 'Convertissez des plans DXF en vecteurs SVG en ligne. Parfait pour le web, laser et CNC.',
    h1En: 'Free DXF to SVG Vector Converter & CAD Tool',
    h1Fr: 'Convertisseur DXF en SVG Gratuit & Outil CAO',
    featureEn: 'Accurate scale matching, multi-layer conversion, clean path export, and CNC routing.',
    featureFr: 'Mise à l\'échelle précise, conversion multi-calques, export de tracés et usinage CNC.'
  },
  {
    id: 'glb-to-html',
    ref: 's3dviewer',
    titleEn: 'Convert GLB to Interactive HTML Exporter | Studios-Pro',
    titleFr: 'Convertir GLB en HTML interactif | Studios-Pro',
    descEn: 'Convert binary GLB models into standalone, interactive HTML pages. Embed 3D models anywhere.',
    descFr: 'Convertissez des modèles GLB en pages HTML interactives autonomes. Intégrez-les partout.',
    h1En: 'Convert GLB to Standalone Interactive HTML Page',
    h1Fr: 'Convertir GLB en Page HTML Interactive Autonome',
    featureEn: 'Single file self-contained export, fully responsive OrbitControls, and custom backgrounds.',
    featureFr: 'Export de fichier unique autonome, OrbitControls responsive et arrière-plan sur mesure.'
  },
  {
    id: 'stl-to-html',
    ref: 's3dviewer',
    titleEn: 'Convert STL to Interactive HTML Exporter | Studios-Pro',
    titleFr: 'Convertir STL en HTML interactif | Studios-Pro',
    descEn: 'Package STL 3D printing files into offline-ready, standalone interactive HTML files for preview.',
    descFr: 'Emballez des fichiers STL en documents HTML interactifs autonomes pour prévisualisation.',
    h1En: 'Convert STL to Standalone Interactive HTML Page',
    h1Fr: 'Convertir STL en Page HTML Interactive Autonome',
    featureEn: 'Color and lighting customization, distance measurement tools, slicing, and HTML download.',
    featureFr: 'Personnalisation des couleurs, outils de mesure de distance, coupe de section et export HTML.'
  },
  {
    id: '2d-sketch-to-3d',
    ref: 'spro',
    titleEn: 'Free Online 2D Sketch to 3D Model Converter | Studios-Pro',
    titleFr: 'Convertisseur de Dessin 2D en Modèle 3D Gratuit | Studios-Pro',
    descEn: 'Draw a 2D sketch or upload a drawing and instantly extrude it into an interactive 3D model. Export to OBJ, HTML, or view in AR.',
    descFr: 'Dessinez un croquis 2D ou téléchargez un dessin et extrudez-le instantanément en modèle 3D interactif. Exportez en OBJ, HTML ou AR.',
    h1En: 'Free Online 2D Sketch to 3D Model Extruder',
    h1Fr: 'Convertisseur de Croquis 2D en Modèle 3D Gratuit',
    featureEn: 'Interactive drawing canvas, precise thickness controls, custom heightmaps, and OBJ/HTML/AR export.',
    featureFr: 'Canevas de dessin interactif, contrôle de l\'épaisseur, cartes de hauteur et export OBJ/HTML/AR.'
  },
  {
    id: 'text-to-3d-model',
    ref: 'spro',
    titleEn: 'Free Online Text to 3D Model Generator | Studios-Pro',
    titleFr: 'Générateur de Texte en Modèle 3D Gratuit en Ligne | Studios-Pro',
    descEn: 'Type any text, choose your font, customize extrusion depth, bevels, and download as 3D OBJ model or standalone HTML.',
    descFr: 'Saisissez du texte, choisissez votre police, ajustez la profondeur et téléchargez en modèle 3D OBJ ou HTML autonome.',
    h1En: 'Free Online 3D Text & Logo Extrusion Creator',
    h1Fr: 'Générateur de Texte 3D & Logos Gratuit en Ligne',
    featureEn: 'Custom typography extrusion, depth and bevel scaling, direct live preview, and OBJ/HTML export.',
    featureFr: 'Extrusion de typographie sur mesure, échelle de profondeur, aperçu en direct et export OBJ/HTML.'
  },
  {
    id: 'svg-to-3d-model',
    ref: 'spro',
    titleEn: 'Free Online SVG to 3D Extruder Converter | Studios-Pro',
    titleFr: 'Convertisseur SVG en Modèle 3D Gratuit en Ligne | Studios-Pro',
    descEn: 'Upload vector SVG paths and extrude them into high-quality 3D geometry online. Download as OBJ or interactive HTML.',
    descFr: 'Téléchargez des tracés vectoriels SVG et extrudez-les en géométrie 3D de haute qualité. Téléchargez en OBJ ou HTML.',
    h1En: 'Free Online SVG Vector to 3D Shape Converter',
    h1Fr: 'Convertisseur de Tracés Vectoriels SVG en 3D Gratuit',
    featureEn: 'Accurate vector path scaling, extrusion depth adjuster, live PBR rendering, and standalone HTML export.',
    featureFr: 'Mise à l\'échelle des tracés SVG, ajustement de la profondeur, rendu PBR en direct et export HTML.'
  },
  {
    id: 'ai-art-generator',
    ref: 'artgen',
    titleEn: 'Free Online AI Art & Procedural Vector Studio | Studios-Pro',
    titleFr: 'Générateur d\'Art IA & Studio Vectoriel Gratuit | Studios-Pro',
    descEn: 'Generate procedural AI artwork, 3D relief models (STL/OBJ/GLB), vector logos, and recolor DXF CAD files online.',
    descFr: 'Générez des œuvres d\'art IA procédurales, des reliefs 3D (STL/OBJ/GLB), des logos vectoriels et recolorez des fichiers DXF.',
    h1En: 'Free Online AI Art Generator & 3D Relief Studio',
    h1Fr: 'Générateur d\'Art IA Gratuit & Studio de Relief 3D',
    featureEn: '45+ AI generation styles, 35+ vector tools, 3D relief printing export (STL/OBJ/GLB), and DXF CAD layer recoloring.',
    featureFr: '45+ styles de génération IA, 35+ outils vectoriels, export de relief 3D (STL/OBJ/GLB) et recoloration DXF.'
  },
  {
    id: 'procedural-logo-maker',
    ref: 'artgen',
    titleEn: 'Free AI Vector Brand Logo Generator | Studios-Pro',
    titleFr: 'Générateur de Logo Vectoriel IA Gratuit | Studios-Pro',
    descEn: 'Create unique themed vector brand logos (Dragon, Lion, Crown, Rocket, Guitar) and export as 3D printable STL or OBJ.',
    descFr: 'Créez des logos vectoriels thématiques uniques (Dragon, Lion, Couronne, Riquette, Guitare) et exportez en STL ou OBJ 3D.',
    h1En: 'Free AI Vector Brand Logo & 3D Emblem Generator',
    h1Fr: 'Générateur de Logos Vectoriels IA & Emblèmes 3D Gratuit',
    featureEn: 'Themed vector emblem algorithms, customizable brand & tagline text, high-res PNG, SVG, and 3D STL export.',
    featureFr: 'Algorithmes d\'emblèmes thématiques, texte personnalisable, PNG haute rés, SVG et export STL 3D.'
  },
  {
    id: '2d-canvas-to-3d-relief',
    ref: 'artgen',
    titleEn: 'Free 2D Canvas to 3D Relief Printer Generator | Studios-Pro',
    titleFr: 'Générateur de Relief 3D à partir de Dessin 2D Gratuit | Studios-Pro',
    descEn: 'Convert 2D canvas artwork into high-precision 3D printable relief models (STL, OBJ, GLB) with watertight geometry.',
    descFr: 'Convertissez des dessins 2D en modèles de relief 3D haute précision (STL, OBJ, GLB) étanches pour l\'impression 3D.',
    h1En: 'Free 2D Canvas to 3D Relief STL Exporter',
    h1Fr: 'Générateur de Relief 3D STL à partir de Dessin 2D Gratuit',
    featureEn: 'Watertight 3D mesh generation, normal calculation, vertex coloring, and high-fidelity STL, OBJ, GLB export.',
    featureFr: 'Maillage 3D étanche, calcul de normales, coloration de sommets et export STL, OBJ, GLB haute fidélité.'
  },
  {
    id: 'obj-to-stl',
    ref: 's3dviewer',
    titleEn: 'Free Online OBJ to STL 3D Converter | Studios-Pro',
    titleFr: 'Convertisseur OBJ en STL gratuit en ligne | Studios-Pro',
    descEn: 'Convert OBJ 3D mesh files to STL 3D printing format online instantly. No software download required.',
    descFr: 'Convertissez des fichiers OBJ 3D en format STL pour impression 3D en ligne instantanément.',
    h1En: 'Free Online OBJ to STL 3D Mesh Converter',
    h1Fr: 'Convertisseur OBJ en STL Gratuit pour Impression 3D',
    featureEn: 'Instant browser conversion, mesh repair, scaling, watertight verification, and STL export.',
    featureFr: 'Conversion instantanée, réparation de maillage, vérification d\'étanchéité et export STL.'
  },
  {
    id: 'stl-to-obj',
    ref: 's3dviewer',
    titleEn: 'Free Online STL to OBJ 3D Converter | Studios-Pro',
    titleFr: 'Convertisseur STL en OBJ gratuit en ligne | Studios-Pro',
    descEn: 'Convert 3D printing STL files to Wavefront OBJ format with vertex normals and materials online.',
    descFr: 'Convertissez des fichiers STL en format Wavefront OBJ avec normales de sommets en ligne.',
    h1En: 'Free Online STL to OBJ 3D Model Converter',
    h1Fr: 'Convertisseur STL en OBJ Gratuit en Ligne',
    featureEn: 'Fast client-side processing, normal preservation, 3D preview, and OBJ export.',
    featureFr: 'Traitement rapide côté client, préservation des normales, aperçu 3D et export OBJ.'
  },
  {
    id: '2d-image-to-3d-stl',
    ref: 'artgen',
    titleEn: 'Free Online 2D Image to 3D STL Relief Generator | Studios-Pro',
    titleFr: 'Convertisseur Image 2D en STL 3D Gratuit | Studios-Pro',
    descEn: 'Turn 2D photos, logos, or artwork into high-detail 3D printable relief STL models online free.',
    descFr: 'Transformez des photos 2D, logos ou images en modèles STL 3D de relief pour impression 3D.',
    h1En: 'Free Online 2D Photo to 3D Relief STL Exporter',
    h1Fr: 'Générateur de Relief 3D STL à partir de Photo 2D',
    featureEn: 'Heightmap extraction, extrusion scaling, watertight mesh generation, and STL/OBJ download.',
    featureFr: 'Extraction de carte de hauteur, mise à l\'échelle, maillage étanche et téléchargement STL/OBJ.'
  },
  {
    id: 'image-to-depth-map',
    ref: 'depthmaps',
    titleEn: 'Free AI Image to 3D Depth Map Generator | Studios-Pro',
    titleFr: 'Générateur de Carte de Profondeur IA Gratuit | Studios-Pro',
    descEn: 'Extract high-resolution 3D depth maps from any 2D image for CNC carving, lithophanes, and 3D rendering.',
    descFr: 'Extrayez des cartes de profondeur 3D haute résolution à partir d\'images 2D pour usinage CNC et rendu.',
    h1En: 'Free AI Monocular Depth Map Extractor Online',
    h1Fr: 'Générateur de Cartes de Profondeur 3D IA Gratuit',
    featureEn: 'AI depth estimation, grayscale heightmap preview, stereo 3D display, and 16-bit PNG export.',
    featureFr: 'Estimation de profondeur IA, carte de hauteur en niveaux de gris et export PNG 16-bit.'
  },
  {
    id: 'svg-to-dxf',
    ref: 'vcnc',
    titleEn: 'Free Online SVG to DXF Vector Converter for Laser & CNC | Studios-Pro',
    titleFr: 'Convertisseur SVG en DXF gratuit pour Laser & CNC | Studios-Pro',
    descEn: 'Convert SVG vector graphics to AutoCAD DXF format for CNC routers, plasma cutters, and laser engravers.',
    descFr: 'Convertissez des fichiers vectoriels SVG en format DXF AutoCAD pour découpe laser et routeur CNC.',
    h1En: 'Free SVG to DXF Converter for Laser Cutting & CNC Routing',
    h1Fr: 'Convertisseur SVG en DXF Gratuit pour Découpe Laser',
    featureEn: 'Clean CAD vector curves, layer management, scale matching, and instant DXF export.',
    featureFr: 'Courbes CAO nettes, gestion des calques, mise à l\'échelle et export DXF instantané.'
  },
  {
    id: 'dxf-to-gcode',
    ref: 'vcnc',
    titleEn: 'Free Online DXF to CNC G-Code Generator | Studios-Pro',
    titleFr: 'Générateur de G-Code CNC à partir de DXF Gratuit | Studios-Pro',
    descEn: 'Convert DXF CAD blueprints to CNC machine G-Code toolpaths online for milling and laser cutting.',
    descFr: 'Convertissez des plans DXF CAO en parcours d\'outils G-Code CNC en ligne pour usinage et laser.',
    h1En: 'Free DXF to G-Code CNC Toolpath Converter',
    h1Fr: 'Générateur de Parcours G-Code CNC depuis DXF Gratuit',
    featureEn: 'Tool diameter offset, feedrate controls, 3D toolpath preview, and G-Code file download.',
    featureFr: 'Compensation de diamètre d\'outil, contrôle des avances, aperçu 3D et export G-Code.'
  },
  {
    id: 'photo-to-3d-relief-stl',
    ref: 'depth-maps',
    titleEn: 'Convert Photo to 3D Relief STL Online Free | Studios-Pro',
    titleFr: 'Convertir Photo en Bas-Relief 3D STL Gratuit | Studios-Pro',
    descEn: 'Turn any 2D photo, picture, or sketch into a 3D relief STL file for CNC wood carving and 3D printing. 100% free online converter with instant AI depth maps.',
    descFr: 'Transformez n\'importe quelle photo 2D ou dessin en fichier STL bas-relief 3D pour gravure CNC et impression 3D. Convertisseur en ligne 100% gratuit avec cartes de profondeur IA.',
    h1En: 'Free Photo to 3D Relief STL Converter for CNC & 3D Printing',
    h1Fr: 'Convertisseur Photo en Relief 3D STL Gratuit pour CNC & Impression 3D',
    featureEn: 'AI monocular depth estimation, customizable relief height and smoothing, inverted bas-relief carving, and instant watertight STL download.',
    featureFr: 'Estimation de profondeur par IA, hauteur de relief et lissage ajustables, bas-relief inversé et téléchargement direct STL étanche.'
  },
  {
    id: 'photo-to-filament-painting-3mf',
    ref: 'filament-painting-studio',
    titleEn: 'Convert Photo to Multi-Color 3MF Filament Painting Online | Studios-Pro',
    titleFr: 'Convertir Photo en Filament Painting 3MF Multi-Couleur en Ligne | Studios-Pro',
    descEn: 'Convert 2D JPG/PNG photographs into multi-color filament painting reliefs and native Bambu Studio / OrcaSlicer auto-swap 3MF files with Kubelka-Munk TD physics and Camera TD calibration.',
    descFr: 'Convertissez des photos 2D JPG/PNG en tableaux de filaments 3D et fichiers 3MF natifs Bambu Studio / OrcaSlicer avec changements de couche automatiques, physique TD Kubelka-Munk et calibration Caméra TD.',
    h1En: 'Convert Photo to Multi-Color Filament Painting 3MF Online',
    h1Fr: 'Convertir une Photo en Filament Painting 3MF Multi-Couleur en Ligne',
    featureEn: 'Linear-RGB Kubelka-Munk TD blending, 250+ commercial spools + My Spool Rack (.hfp import), Camera TD auto-calibrator, ΔE2000 heatmap, CMYW color lithophanes, and native Bambu/Orca auto-swap 3MF export.',
    featureFr: 'Mélange optique Kubelka-Munk TD en RVB linéaire, 250+ bobines + Mon Rack (.hfp), auto-calibrateur Caméra TD, carte ΔE2000, lithophanies couleur CMYW et export 3MF auto-swap Bambu/Orca.',
    ogImage: 'https://studios-pro.com/og_filament_painting_studio.jpg'
  }
];

const nicheTools = [
  {
    id: 'lithophane-maker-online',
    ref: 'depth-maps',
    titleEn: 'Free Online 3D Lithophane Maker & STL Generator | Studios-Pro',
    titleFr: 'Générateur de Lithophanie 3D Gratuit en Ligne & STL | Studios-Pro',
    descEn: 'Convert 2D photos into 3D printable flat, curved, or spherical lithophanes. Export high-precision STL mesh files online without software downloads.',
    descFr: 'Convertissez des photos 2D en lithophanies 3D plates, courbes ou sphériques. Exportez des fichiers STL haute précision sans installer de logiciel.',
    h1En: 'Free Online 3D Lithophane Maker & STL Generator',
    h1Fr: 'Générateur de Lithophanie 3D & Export STL Gratuit',
    featureEn: 'Instant AI depth mapping, curved & cylinder lithophane formats, preview lighting simulator, and direct STL export.',
    featureFr: 'Cartographie de profondeur par IA, formats courbes et cylindriques, simulateur d\'éclairage et export STL direct.'
  },
  {
    id: 'cookie-cutter-stl-generator',
    ref: 'artgen',
    titleEn: 'Free Online Cookie Cutter 3D Model Maker (STL) | Studios-Pro',
    titleFr: 'Générateur d\'Emporte-Pièce 3D en Ligne Gratuit (STL) | Studios-Pro',
    descEn: 'Turn any silhouette, drawing, or logo into a 3D printable cookie cutter with custom blade height, flange, and bevels. Download STL files instantly.',
    descFr: 'Transformez n\'importe quelle silhouette ou logo en emporte-pièce 3D imprimable avec hauteur et rebord sur mesure. Téléchargement STL instantané.',
    h1En: 'Free Online Cookie Cutter 3D Model Maker',
    h1Fr: 'Générateur d\'Emporte-Pièce 3D Imprimable Gratuit',
    featureEn: 'Custom wall thickness, reinforced pressing handle, sharp cutting blade bevels, and watertight STL export.',
    featureFr: 'Épaisseur de paroi ajustable, rebord de renfort ergonomique, biseau de coupe net et export STL étanche.'
  },
  {
    id: '3d-keychain-name-generator',
    ref: 'spro',
    titleEn: 'Custom 3D Name Keychain & Tag Generator Online | Studios-Pro',
    titleFr: 'Générateur de Porte-Clés Personnalisé 3D en Ligne | Studios-Pro',
    descEn: 'Create personalized 3D printable keychains, dog tags, and bag tags with custom fonts, borders, and hanging loops. Export ready-to-print STL models.',
    descFr: 'Créez des porte-clés et médailles personnalisés imprimables en 3D avec polices et anneaux de fixation sur mesure. Exportez en STL.',
    h1En: 'Custom 3D Name Keychain & Tag Generator',
    h1Fr: 'Générateur de Porte-Clés & Médailles 3D Personnalisés',
    featureEn: 'Multiple typography choices, auto-generated keyring loop, dual-color layer height preview, and direct STL download.',
    featureFr: 'Multiples polices, anneau de porte-clés automatique, prévisualisation bi-couleur et téléchargement STL direct.'
  },
  {
    id: 'laser-cut-box-generator',
    ref: 'maker7',
    titleEn: 'Parametric Laser Cut Box Maker with Finger Joints (DXF/SVG) | Studios-Pro',
    titleFr: 'Générateur de Boîtes Découpées Laser avec Boîtiers Crantés | Studios-Pro',
    descEn: 'Generate parametric finger-jointed enclosure boxes for laser cutting. Customize width, height, depth, tab sizes, kerf, and export CAD DXF or SVG.',
    descFr: 'Générez des boîtes à encoches paramétriques pour découpe laser. Ajustez dimensions, crans, compensation de trait et exportez en DXF ou SVG.',
    h1En: 'Parametric Laser Cut Box Maker (Finger Joints)',
    h1Fr: 'Générateur de Boîtes Découpées Laser Paramétriques',
    featureEn: 'Laser kerf compensation, sliding or hinged lid options, T-slot fastener support, and instant DXF/SVG blueprint export.',
    featureFr: 'Compensation de trait laser, couvercles coulissants ou sur charnières, assemblage par crans et export DXF/SVG instantané.'
  },
  {
    id: 'gcode-previewer-online',
    ref: 'vcnc',
    titleEn: 'Free Online CNC & Laser G-Code Visualizer | Studios-Pro',
    titleFr: 'Visualiseur de G-Code CNC & Laser Gratuit en Ligne | Studios-Pro',
    descEn: 'Inspect, simulate, and verify CNC toolpaths and laser G-code files directly in your web browser. Check travel speeds, cut depths, and stepover.',
    descFr: 'Inspectez, simulez et vérifiez les trajectoires d\'outils CNC et fichiers G-code laser directement dans votre navigateur.',
    h1En: 'Free Online CNC & Laser G-Code Toolpath Visualizer',
    h1Fr: 'Visualiseur de Trajectoires G-Code CNC & Laser Gratuit',
    featureEn: 'Interactive 3D toolpath visualization, feedrate color coding, spindle speed simulator, and dimension boundary inspection.',
    featureFr: 'Visualisation 3D interactive du parcours d\'outil, code couleur de vitesse d\'avance et vérification des dimensions.'
  },
  {
    id: 'image-to-cnc-relief',
    ref: 'depth-maps',
    titleEn: 'Convert Image to 3D CNC Relief & Wood Carving STL | Studios-Pro',
    titleFr: 'Convertir Image en Relief 3D CNC & Sculpture Bois STL | Studios-Pro',
    descEn: 'Transform 2D photos and graphics into high-resolution 3D heightmaps and watertight STL relief meshes for CNC wood carving and rotary milling.',
    descFr: 'Transformez des photos 2D en bas-reliefs 3D haute résolution et maillages STL étanches pour sculpture bois CNC et fraisage.',
    h1En: 'Convert 2D Images to 3D CNC Relief & STL Bas-Relief',
    h1Fr: 'Convertir Images 2D en Bas-Relief 3D CNC & STL',
    featureEn: 'AI monocular depth estimation, smooth Gaussian filter beveling, z-height carving limiters, and high-density STL export.',
    featureFr: 'Estimation de profondeur IA, lissage gaussien des arêtes, limiteur de hauteur Z et export STL haute densité.'
  },
  {
    id: 'gear-sprocket-generator-dxf',
    ref: 'mech-gen-pro',
    titleEn: 'Parametric Mechanical Gear & Sprocket Generator (DXF/SVG/STL) | Studios-Pro',
    titleFr: 'Générateur d\'Engrenages & Pignons Paramétrique (DXF/SVG/STL) | Studios-Pro',
    descEn: 'Design involute spur gears, internal gears, planetary gearboxes, and roller chain sprockets. Export CAD DXF, SVG paths, and 3D STL meshes.',
    descFr: 'Concevez des engrenages droits à développante, des trains planétaires et pignons de chaîne. Exportez en DXF CAO, SVG et STL 3D.',
    h1En: 'Parametric Mechanical Gear & Sprocket Generator',
    h1Fr: 'Générateur Paramétrique d\'Engrenages & Pignons',
    featureEn: 'Pressure angle adjustment, tooth module sizing, pitch circle calculations, and DXF/SVG/STL multi-format export.',
    featureFr: 'Ajustement de l\'angle de pression, calcul du pas et du module, aperçu cinématique et export multi-format.'
  },
  {
    id: 'custom-3d-ring-designer',
    ref: 'jewelry-pro',
    titleEn: 'Free Online 3D Printable Ring & Jewelry Designer | Studios-Pro',
    titleFr: 'Concepteur de Bagues & Bijoux 3D Imprimables Gratuit | Studios-Pro',
    descEn: 'Design custom bands, signet rings, engraved pendants, and jewelry mounts with real-world millimeter sizing. Export 3D STL files for lost-wax casting.',
    descFr: 'Concevez des alliances, chevalières et pendentifs gravés avec dimensions millimétriques réelles. Exportez en STL pour fonte à cire perdue.',
    h1En: 'Free Online 3D Printable Ring & Jewelry Designer',
    h1Fr: 'Concepteur de Bagues & Bijoux 3D Imprimables Gratuit',
    featureEn: 'Ring sizing chart (US/EU/UK), gem bezel mounts, embossed custom text engraving, and precision jewelry STL export.',
    featureFr: 'Tableau des tailles de bague US/EU, sertissages de pierres, gravure de texte et export STL bijouterie haute précision.'
  },
  {
    id: 'svg-to-gcode-laser-engraver',
    ref: 'vcnc',
    titleEn: 'Free SVG to Laser Engraver G-Code Converter | Studios-Pro',
    titleFr: 'Convertisseur SVG en G-Code pour Graveur Laser Gratuit | Studios-Pro',
    descEn: 'Convert vector SVG graphics into optimized G-Code toolpaths for GRBL laser cutters, diode engravers, and CNC routers in seconds.',
    descFr: 'Convertissez des fichiers vectoriels SVG en parcours G-Code optimisés pour découpeurs laser GRBL et routeurs CNC.',
    h1En: 'Free SVG to Laser Engraver G-Code Converter',
    h1Fr: 'Convertisseur SVG en G-Code Graveur Laser Gratuit',
    featureEn: 'GRBL / Marlin firmware compatibility, laser power S-value mapping, travel speed optimization, and instant G-Code export.',
    featureFr: 'Compatibilité firmwares GRBL et Marlin, modulation de puissance laser, optimisation des trajets à vide et export G-Code.'
  },
  {
    id: '3d-text-extruder-online',
    ref: 'spro',
    titleEn: 'Free Online 3D Text Extruder & Embosser to STL | Studios-Pro',
    titleFr: 'Extrudeur de Texte 3D en Ligne Gratuit vers STL | Studios-Pro',
    descEn: 'Extrude any 2D typography or custom message into solid 3D printable meshes. Customize bevels, curved baselines, and download STL/OBJ.',
    descFr: 'Extrudez n\'importe quelle typographie ou message en maillage 3D imprimable solide. Personnalisez les biseaux et téléchargez en STL/OBJ.',
    h1En: 'Free Online 3D Text Extruder & Embosser to STL',
    h1Fr: 'Extrudeur de Texte 3D & Lettrage vers STL Gratuit',
    featureEn: 'Google Fonts typography integration, extrusion depth slider, baseplate backing option, and instant STL 3D printing export.',
    featureFr: 'Intégration typographique Google Fonts, curseur de profondeur, socle de support automatique et export STL instantané.'
  },
  {
    id: '3d-print-file-analyzer',
    ref: 's3dviewer',
    titleEn: 'Free 3D Print File Analyzer & Mesh Checker Online | Studios-Pro',
    titleFr: 'Analyseur de Fichiers d\'Impression 3D & Vérificateur de Maillage Gratuit | Studios-Pro',
    descEn: 'Check and analyze STL, OBJ, and 3MF models for 3D printing. Inspect bounding box dimensions, volume, surface area, polygon count, and manifold watertightness.',
    descFr: 'Analysez et vérifiez vos modèles STL, OBJ et 3MF pour l\'impression 3D. Inspectez dimensions, volume, surface, nombre de polygones et étanchéité.',
    h1En: 'Free Online 3D Print File Analyzer & Mesh Inspector',
    h1Fr: 'Analyseur de Fichiers d\'Impression 3D & Inspecteur de Maillage Gratuit',
    featureEn: 'Instant bounding box dimensions in mm/inches, automated volume and weight estimation, triangle count check, and 3D cross-section inspection.',
    featureFr: 'Dimensions de boîte englobante en mm/pouces, estimation de volume et poids, calcul de polygones et coupe transversale 3D.'
  },
  {
    id: '3d-watch-mechanism-generator',
    ref: 'polymorph',
    titleEn: 'Free Online 3D Watch Mechanism Generator (STL/OBJ) | Studios-Pro',
    titleFr: 'Générateur de Mécanisme de Montre 3D Gratuit (STL/OBJ) | Studios-Pro',
    descEn: 'Design real 3D printable mechanical watch movements, tourbillons, skeleton dials, cases, bezels, and luxury bracelets online. Export watertight STL/OBJ files.',
    descFr: 'Concevez de véritables mouvements de montre mécaniques imprimables en 3D, tourbillons, cadrans squelette, boîtiers et bracelets de luxe. Exportez en STL/OBJ.',
    h1En: 'Free Online 3D Watch Movement & Horology Generator',
    h1Fr: 'Générateur de Mouvements d\'Horlogerie & Montres 3D Gratuit',
    featureEn: 'Procedural tourbillon, gyrotourbillon, co-axial escapement, skeleton dial guilloché, luxury watch cases (Oyster, Cushion, Royal Oak), Milanese mesh bracelets, and watertight 3D STL/OBJ export.',
    featureFr: 'Tourbillon procédural, gyrotourbillon, échappement coaxial, guilloché squelette, boîtiers de luxe (Oyster, Coussin, Royal Oak), bracelets milanais et export STL/OBJ étanche.'
  },
  {
    id: 'cryptex-puzzle-box-stl-generator',
    ref: 'polymorph',
    titleEn: 'Free Online Cryptex & Puzzle Box 3D STL Generator | Studios-Pro',
    titleFr: 'Générateur de Cryptex & Boîte Secrète 3D STL Gratuit | Studios-Pro',
    descEn: 'Create custom 3D printable Da Vinci Cryptex puzzle cylinders with secret passwords, Japanese trick boxes, and 3D maze spheres. Export ready-to-print STL files.',
    descFr: 'Créez des cylindres Cryptex Da Vinci personnalisés avec mot de passe secret, des boîtes japonaises à tiroirs et des sphères labyrinthes 3D. Exportez en STL.',
    h1En: 'Free Online Cryptex & Mechanical Puzzle Box STL Generator',
    h1Fr: 'Générateur de Cryptex & Casse-Tête Mécanique 3D Gratuit',
    featureEn: 'Customizable 5-letter rotating cipher dials, internal hidden chamber, Japanese Himitsu-Bako sliding trick panels, and print-in-place tolerances for STL/OBJ export.',
    featureFr: 'Cadrans rotatifs à 5 lettres personnalisables, compartiment secret interne, panneaux coulissants Himitsu-Bako et tolérances d\'impression pour export STL/OBJ.'
  },
  {
    id: 'ambiguous-cylinder-illusion-maker',
    ref: 'polymorph',
    titleEn: 'Ambiguous Cylinder Illusion 3D Model Maker (STL) | Studios-Pro',
    titleFr: 'Générateur d\'Illusion de Cylindre Ambigu 3D (STL) | Studios-Pro',
    descEn: 'Generate 3D printable Kokichi Sugihara ambiguous cylinder illusions that appear circular from one angle and square in a mirror. Download STL files instantly.',
    descFr: 'Générez des illusions d\'optique de cylindre ambigu de Kokichi Sugihara qui semblent circulaires sous un angle et carrées dans un miroir. Téléchargez en STL.',
    h1En: 'Online Ambiguous Cylinder & Optical Illusion 3D Generator',
    h1Fr: 'Générateur d\'Illusions d\'Optique & Cylindres Ambigus 3D',
    featureEn: 'Sugihara mathematical wave equations, dual-perspective anamorphic curves, mirror viewing optimization, and watertight 3D printable STL mesh export.',
    featureFr: 'Équations mathématiques d\'ondes de Sugihara, courbes anamorphiques à double perspective, optimisation miroir et export STL étanche.'
  },
  {
    id: 'pepakura-papercraft-3d-unfolder',
    ref: 'polymorph',
    titleEn: 'Free Online 3D to Papercraft Unfolder (Pepakura Alternative) | Studios-Pro',
    titleFr: 'Déplieur 3D vers Papercraft en Ligne Gratuit (Alternative Pepakura) | Studios-Pro',
    descEn: 'Unfold any 3D model into 2D printable papercraft nets with numbered gluing tabs and crease fold lines. Export to PDF, SVG, or DXF for printing and cutting.',
    descFr: 'Dépliez n\'importe quel modèle 3D en patrons de papercraft 2D avec onglets de collage numérotés et lignes de pliage. Exportez en PDF, SVG ou DXF.',
    h1En: 'Free Online 3D Mesh to Papercraft 2D Pattern Unfolder',
    h1Fr: 'Déplieur de Modèles 3D en Patrons Papercraft 2D Gratuit',
    featureEn: 'Automated 3D polygon unwrapping, boundary edge seams, numbered trapezoidal glue tabs, valley/mountain fold indicators, and printable PDF/SVG vector export.',
    featureFr: 'Dépliage polygonal 3D automatique, découpe de coutures, languettes de colle trapézoïdales numérotées, plis vallée/montagne et export vectoriel PDF/SVG.'
  },
  {
    id: 'flexi-articulated-3d-generator',
    ref: 'polymorph',
    titleEn: 'Free Print-in-Place Flexi Articulated 3D Model Maker | Studios-Pro',
    titleFr: 'Générateur de Modèles Articulés Flexi 3D Imprimables en Place | Studios-Pro',
    descEn: 'Generate print-in-place articulated flexi dragons, snakes, lizards, and triple-gimbal gyro fidget spinners online. Download ready-to-print STL files.',
    descFr: 'Générez des dragons articulés flexi, serpents, lézards et gyroscopes à cardans imprimables en une seule pièce sans assemblage. Téléchargez en STL.',
    h1En: 'Free Print-in-Place Flexi Articulated 3D Model Generator',
    h1Fr: 'Générateur de Modèles 3D Articulés Flexi Print-in-Place',
    featureEn: 'Integrated interlocking hinge mechanics, zero-assembly print-in-place tolerances, multi-joint flex motion physics, and watertight 3D STL export.',
    featureFr: 'Mécanismes de charnières emboîtables, tolérances d\'impression sans assemblage, physique articulée multi-segments et export STL 3D étanche.'
  },
  {
    id: 'dungeon-tiles-rpg-scenery-generator',
    ref: 'polymorph',
    titleEn: 'Free 3D Printable Modular Dungeon Tile & Scenery Maker | Studios-Pro',
    titleFr: 'Générateur de Tuiles de Donjon & Décors RPG 3D Imprimables | Studios-Pro',
    descEn: 'Create modular 28mm tabletop RPG dungeon tiles, cobblestone crypts, gothic doors, treasure chests, and stone walls compatible with OpenLOCK and OpenForge. Export STL.',
    descFr: 'Créez des tuiles de donjon modulaires 28mm, cryptes pavées, portes gothiques et murs de pierre compatibles OpenLOCK et OpenForge. Exportez en STL.',
    h1En: 'Modular 3D Printable Dungeon Tiles & Tabletop Scenery Generator',
    h1Fr: 'Générateur de Décors & Tuiles de Donjon 3D pour JDR sur Table',
    featureEn: '28mm heroic miniature scale, OpenLOCK and magnetic clip slots, procedural stone textures, modular wall connectors, and batch STL 3D print export.',
    featureFr: 'Échelle figurines 28mm, fentes de clips magnétiques et OpenLOCK, textures de pierre procédurales, connecteurs modulaires et export par lot STL 3D.'
  },
  {
    id: '3d-topographic-terrain-cityscape-generator',
    ref: 'polymorph',
    titleEn: 'Free 3D Topographic Terrain & Cityscape Map Generator | Studios-Pro',
    titleFr: 'Générateur de Relief Topographique & Ville 3D Gratuit | Studios-Pro',
    descEn: 'Generate 3D printable topographic relief maps and urban cityscapes from real-world elevation data with multi-tile interlocking dovetails. Export STL.',
    descFr: 'Générez des cartes de relief topographique et des paysages urbains 3D imprimables à partir de données réelles d\'élévation avec tuiles emboîtables. Exportez en STL.',
    h1En: 'Free 3D Topographic Terrain & 3D Cityscape Generator',
    h1Fr: 'Générateur de Terrains Topographiques & Villes 3D Gratuit',
    featureEn: 'Real-world mountain elevation grids, OpenStreetMap 3D building extrusions, modular 2x2/3x3 dovetail tile splitting with magnet sockets, and STL export.',
    featureFr: 'Grilles d\'élévation réelles, bâtiments 3D OpenStreetMap, découpage modulaire 2x2/3x3 à queue d\'aronde et aimants, et export STL.'
  },
  {
    id: 'voronoi-parametric-lamp-vase-generator',
    ref: 'polymorph',
    titleEn: 'Free Parametric Voronoi 3D Vase & Lampshade Generator (STL) | Studios-Pro',
    titleFr: 'Générateur Paramétrique de Vases & Abat-Jour Voronoi 3D (STL) | Studios-Pro',
    descEn: 'Design mathematical Voronoi cellular lampshades, organic spiral vases, and helical plant pots for 3D printing. Download watertight STL files.',
    descFr: 'Concevez des abat-jour cellulaires Voronoi, vases spirales organiques et pots hélicoïdaux pour l\'impression 3D. Téléchargez des fichiers STL étanches.',
    h1En: 'Parametric Voronoi 3D Vase & Lampshade Generator',
    h1Fr: 'Générateur de Vases & Abat-Jour Voronoi 3D Paramétrique',
    featureEn: 'Parametric Voronoi tessellation, spiral curve frequency controls, dual-wall watertight thickness, spiral vase mode preview, and direct STL export.',
    featureFr: 'Pavages de Voronoi paramétriques, contrôle de fréquence de spirale, double paroi étanche, mode vase et export STL direct.'
  },
  {
    id: 'multicolor-3mf-painter',
    ref: 'painter',
    titleEn: 'Free Online Multi-Color 3MF Painter & AMS Model Colorizer | Studios-Pro',
    titleFr: 'Colorateur 3D 3MF Multi-Couleurs en Ligne Gratuit (Bambu AMS) | Studios-Pro',
    descEn: 'Colorize 3D models online for Bambu AMS, OrcaSlicer, and Prusa MMU. Paint STL and 3MF models in browser with AI Auto-Color and export multi-part 3MF files.',
    descFr: 'Coloriez des modèles 3D pour Bambu AMS, OrcaSlicer et Prusa MMU. Peignez vos fichiers STL et 3MF en ligne avec l\'IA et exportez en 3MF multi-pièces.',
    h1En: 'Free Online Multi-Color 3MF Painter & AMS Model Colorizer',
    h1Fr: 'Colorateur 3D 3MF Multi-Couleurs en Ligne Gratuit (Bambu AMS)',
    featureEn: 'AI 3D geometry auto-painter, 16-color filament swatches, relief separation, cavity ink coloring, purge waste optimizer, and native multi-part 3MF export.',
    featureFr: 'Peinture IA intelligente par détection anatomique, nuancier 16 filaments, séparation de relief, coloration de rainures, optimiseur de purge et export 3MF multi-pièces natif.',
    ogImage: 'https://studios-pro.com/og_multicolor_3mf_painter.jpg'
  },
  {
    id: '3d-qr-wifi-coaster-generator',
    ref: 'coaster',
    titleEn: 'Free 3D QR Code & Wi-Fi Coaster Generator (3MF/STL) | Studios-Pro',
    titleFr: 'Générateur de Sous-Verres QR Code & Wi-Fi 3D Gratuit (3MF/STL) | Studios-Pro',
    descEn: 'Generate custom 3D coasters, desk stands, table tents, fridge magnets, and shape-matched caddy racks with verified scannable Wi-Fi, Airbnb, SEPA, and menu QR codes. Export universal 3MF, Binary STLs, and true vector DXF/SVG.',
    descFr: 'Générez des sous-verres 3D, supports bureau, chevalets, magnets et range-verres avec QR codes vérifiés pour Wi-Fi, Airbnb, SEPA et menus. Exportez en 3MF universel, STL binaires et DXF/SVG vectoriels.',
    h1En: 'Free 3D Scannable QR Code & Wi-Fi Coaster Generator',
    h1Fr: 'Générateur de Sous-Verres & Supports QR Code & Wi-Fi 3D Gratuit',
    featureEn: '14 QR presets (Wi-Fi, Airbnb 2-in-1, SEPA, Menu, Review, vCard), real jsQR optical verification, White Quiet-Zone ISO backplate, zero-overlap Flush/Face-Down PEI & carved Debossed CAD, 10 shapes, sealed NFC & magnet pockets, CSV Batch Pro with 256×256 plate packing, 6-min calibration swatch, and 4K Showcase Studio.',
    featureFr: '14 préréglages QR (Wi-Fi, Airbnb 2-en-1, SEPA, Menu, Avis, vCard), vérification optique jsQR réelle, plaque blanche Quiet-Zone ISO, CAO Flush/Face-Down PEI zéro chevauchement et cavités gravées, 10 formes, puce NFC scellée & aimants, Lots Pro CSV sur plateaux 256×256, échantillon calibration 6 min et Studio Photo 4K.',
    ogImage: 'https://studios-pro.com/og_3d_qr_coaster.jpg'
  },
  {
    id: 'filament-painting-studio-online',
    ref: 'filament-painting-studio',
    titleEn: 'Free Online Filament Painting & Layer-Swap Studio | Studios-Pro',
    titleFr: 'Studio Gratuit de Filament Painting & Changement de Couche en Ligne | Studios-Pro',
    descEn: 'Turn any photograph into a photorealistic multi-color 3D filament painting or CMYW color lithophane. Kubelka-Munk TD physics, Camera TD auto-calibrator, 250+ spools, interlocking murals, and native Bambu/Orca 3MF export.',
    descFr: 'Transformez vos photos en peintures de filaments 3D photoréalistes ou lithophanies couleur CMYW. Physique TD Kubelka-Munk, Caméra TD, 250+ bobines, fresques à queue d\'aronde et export 3MF Bambu/Orca.',
    h1En: 'Free Online Filament Painting & Layer-Swap 3D Studio',
    h1Fr: 'Studio de Peinture de Filaments & Changement de Couche 3D Gratuit',
    featureEn: 'Kubelka-Munk TD optical engine, Smartphone Camera TD Auto-Calibrator, My Spool Rack (250+ Bambu/Polymaker/Sunlu/eSUN/Prusament spools + .hfp import), ΔE2000 heatmap, CMYW color lithophanes, interlocking dovetail murals, 4K studio mockups, standalone 3D HTML client proof, and native auto-swap 3MF.',
    featureFr: 'Moteur optique Kubelka-Munk TD, Auto-Calibrateur Caméra TD, Mon Rack (250+ bobines Bambu/Polymaker/Sunlu/eSUN/Prusament + import .hfp), carte ΔE2000, lithophanies CMYW, fresques murales emboîtables, mockups 4K, aperçu HTML 3D autonome et 3MF auto-swap natif.',
    ogImage: 'https://studios-pro.com/og_filament_painting_studio.jpg'
  },
  {
    id: 'photo-to-3d-4d-relief-glb-stl',
    ref: 'n3d',
    titleEn: 'Free Photo to 3D Bas-Relief STL & 4D Animated GLB Generator | Studios-Pro',
    titleFr: 'Convertisseur Photo en Bas-Relief 3D STL & GLB 4D Animé Gratuit | Studios-Pro',
    descEn: 'Convert any 2D photograph into an ultra-smooth 3D portrait bas-relief STL/OBJ or 60 FPS animated 4D GLB and video hologram online in your browser.',
    descFr: 'Transformez n\'importe quelle photo 2D en bas-relief 3D ultra-lisse STL/OBJ ou modèle GLB 4D animé à 60 FPS et vidéo hologramme en ligne.',
    h1En: 'Free Photo to 3D Ultra Bas-Relief STL & 4D Animated GLB Studio',
    h1Fr: 'Studio Photo vers Bas-Relief 3D Ultra STL & GLB 4D Animé Gratuit',
    featureEn: 'Multi-scale Gaussian volume sculpting, anti-spike slope clamping, true RGB photo vertex color baking, 5 live 60 FPS 4D animations, and STL/OBJ/GLB/Video export.',
    featureFr: 'Sculpture volumétrique multi-échelle, limiteur de pente anti-pics, couleurs photo RVB réelles par sommet, 5 animations 4D 60 FPS et export STL/OBJ/GLB/Vidéo.'
  },
  {
    id: '3d-portrait-bas-relief-coin-medal-maker',
    ref: 'n3d',
    titleEn: 'Free 3D Portrait Bas-Relief, Coin & Medal STL Maker Online | Studios-Pro',
    titleFr: 'Créateur de Portrait Bas-Relief 3D, Pièce & Médaille STL Gratuit | Studios-Pro',
    descEn: 'Turn portraits, pets, and logos into 3D printable bas-relief sculptures, commemorative coins, and medals with smooth organic cushions and watertight STL export.',
    descFr: 'Transformez portraits, animaux et logos en sculptures bas-relief 3D, pièces commémoratives et médailles avec coussin organique lisse et export STL étanche.',
    h1En: 'Free Online 3D Portrait Bas-Relief, Coin & Medal STL Sculptor',
    h1Fr: 'Sculpteur en Ligne de Portrait Bas-Relief 3D, Pièces & Médailles STL',
    featureEn: 'Coin & Medal circular bevel framing, portrait dome inflation, bilateral harmonic smoothing, millimeter depth calibration, and watertight binary STL/OBJ export.',
    featureFr: 'Cadre circulaire biseauté pour pièces et médailles, dôme de portrait organique, lissage harmonique bilatéral, calibrage en millimètres et export STL/OBJ étanche.'
  },
  {
    id: 'animated-4d-glb-hologram-creator',
    ref: 'n3d',
    titleEn: 'Free 2D Photo to 4D Animated GLB & Video Hologram Maker | Studios-Pro',
    titleFr: 'Créateur de GLB 4D Animé & Hologramme Vidéo depuis Photo 2D | Studios-Pro',
    descEn: 'Create animated 4D GLB models and 60 FPS turnaround videos from any 2D image with 360 rotation, 3D pulse, levitation float, 2D-to-3D morphing, and surface waves.',
    descFr: 'Créez des modèles GLB 4D animés et des vidéos 60 FPS à partir d\'une photo 2D avec rotation 360°, pulsation 3D, lévitation, morphing 2D-3D et onde de surface.',
    h1En: 'Free 2D Photo to 4D Animated GLB & 60 FPS Video Generator',
    h1Fr: 'Générateur de Modèles GLB 4D Animés & Vidéo 60 FPS depuis Photo',
    featureEn: 'Real-time 60 FPS WebGL 4D viewport, embedded GLTF 2.0 keyframe animations (Rotation, Pulse, Float, Morph, Wave), PBR materials, and 1-click MP4/WebM video recording.',
    featureFr: 'Aperçu WebGL 4D temps réel à 60 FPS, animations clés GLTF 2.0 intégrées (Rotation, Pulsation, Lévitation, Morph, Onde), matériaux PBR et enregistrement vidéo en 1 clic.'
  },
  {
    id: 'photo-to-3d-avatar-figurine-maker',
    ref: 'avatar',
    ogImage: 'https://studios-pro.com/og_avatar_3d_studio.jpg',
    titleEn: 'Free Photo to 3D Avatar & Figurine Maker v12 (3MF/STL) | Studios-Pro',
    titleFr: 'Créateur d\'Avatar & Figurine 3D Photo v12 (3MF/STL) | Studios-Pro',
    descEn: 'Turn any face photo into a watertight 3D figurine or diorama with 24 ultra-real models, Live AI sculpting, Z-SLICE, Time-Lapse .WEBM & Bambu AMS 3MF/STL.',
    descFr: 'Transformez une photo en figurine 3D étanche ou diorama avec 24 modèles ultra-réels, sculpture IA, Z-SLICE, vidéo Time-Lapse .WEBM et export 3MF Bambu AMS.',
    h1En: 'Free Photo to 3D Avatar & Custom Printable Figurine Maker',
    h1Fr: 'Créateur Gratuit d\'Avatar & Figurine 3D Imprimable depuis Photo',
    featureEn: '100% local in-browser 3D face sculpting, 24 ultra-real collector bodies, Live Camera/AI Sculpting, Studio Relighting, 4 AO Ink Washes, vertical Z-SLICE inspection, 9:16/1:1 Time-Lapse AMS .WEBM video, 1-click Multi-Color 3MF Painter & WebAR handoff.',
    featureFr: 'Sculpture faciale 3D 100 % locale, 24 corps ultra-réalistes, sculpture Caméra/IA en direct, ré-éclairage Studio, 4 lavis AO, coupe Z-SLICE, Time-Lapse AMS .WEBM 9:16/1:1, transfert 1-clic vers Peinture 3MF & WebAR.'
  },
  {
    id: '3d-wedding-cake-topper-maker',
    ref: 'avatar',
    titleEn: 'Free Custom 3D Wedding & Birthday Cake Topper Maker from Photo | Studios-Pro',
    titleFr: 'Générateur de Cake Topper Mariage & Anniversaire 3D depuis Photo | Studios-Pro',
    descEn: 'Design personalized 3D printable wedding couple or birthday cake toppers from your photos with tapered cake stakes, 3D names, dates, pets, and watertight STL/3MF export.',
    descFr: 'Créez des cake toppers 3D personnalisés pour mariage ou anniversaire à partir de vos photos avec pics d\'insertion, prénoms 3D, date, animaux et export STL/3MF étanche.',
    h1En: 'Custom 3D Wedding & Birthday Cake Topper Maker from Photo',
    h1Fr: 'Créateur de Cake Topper Mariage & Anniversaire 3D depuis Photo',
    featureEn: '1-Click Wedding & Birthday presets, Couple (2) & Family (3) cast layout, slim wafer deck with twin tapered stakes, custom 3D pedestal text, companion pets, Bambu bed fit checker, and watertight 3MF/STL export.',
    featureFr: 'Préréglages Mariage et Anniversaire en 1 clic, mode Couple (2) et Famille (3), socle fin à 2 pics coniques, texte 3D personnalisé, compagnons, vérificateur de plateau Bambu et export 3MF/STL étanche.'
  },
  {
    id: '3d-photo-medallion-coin-maker',
    ref: 'avatar',
    titleEn: 'Free 3D Photo Medallion Coin, Split-Heart & Magnet Maker | Studios-Pro',
    titleFr: 'Créateur de Médaillon Photo 3D, Cœur Puzzle & Aimant Gratuit | Studios-Pro',
    descEn: 'Sculpt 3D portrait medallions, couple split-heart puzzles, pendants, and fridge magnets from photos. 7 shapes, 100% flat back, zero supports, ~9g PLA, 3MF & STL export.',
    descFr: 'Sculptez des médaillons portrait 3D, cœurs puzzle duo, pendentifs et aimants frigo depuis photo. 7 formes, dos 100 % plat, zéro support, ~9g PLA, export 3MF & STL.',
    h1En: 'Free 3D Photo Medallion Coin, Split-Heart & Fridge Magnet Maker',
    h1Fr: 'Créateur de Médaillon Photo 3D, Cœur Puzzle & Aimant Frigo',
    featureEn: '7 collector coin shapes, guaranteed 100% flat zero-poke-through back, Twin Couple & 2-Piece Split-Heart puzzle modes, 6×2/8×3/10×3 neodymium magnet sockets, optional bail ring, 15° mini desk stand, and back text engraving.',
    featureFr: '7 formes de médaillons, dos 100 % plat garanti sans dépassement, modes Duo et Cœur Puzzle 2 pièces, logement aimant néodyme 6×2/8×3/10×3, anneau pendentif, mini-chevalet 15° et gravure au dos.'
  },
  {
    id: '3d-voiceprint-soundwave-generator',
    ref: 'avatar',
    titleEn: 'Free 3D Printable Voiceprint Soundwave Gift Generator | Studios-Pro',
    titleFr: 'Générateur d\'Onde Vocale 3D Imprimable (Cadeau Personnalisé) | Studios-Pro',
    descEn: 'Record a 3-second voice message locally in your browser and sculpt its real 3D soundwave onto a custom figurine pedestal, medallion coin, or gift plaque in STL & 3MF.',
    descFr: 'Enregistrez un message vocal de 3 secondes localement dans votre navigateur et sculptez son onde sonore 3D sur un socle, un médaillon ou une plaque cadeau en STL & 3MF.',
    h1En: 'Free 3D Printable Voiceprint Soundwave Generator (100% Local)',
    h1Fr: 'Générateur Gratuit d\'Onde Sonore Vocale 3D (100 % Local)',
    featureEn: '100% local Web Audio microphone capture (zero cloud upload), automatic 24-bar 3D relief sculpting on coin backs, pedestals, and collector cards, plus watertight STL & multi-color 3MF export.',
    featureFr: 'Capture micro Web Audio 100 % locale (zéro cloud), sculpture 3D automatique en 24 barres sur verso de médaillon, socle ou carte collector, et export STL/3MF étanche.'
  },
  {
    id: 'free-online-3d-floor-plan-architect',
    ref: 'arp1',
    titleEn: 'Free Online 2D/3D Floor Plan & House Architecture Studio | Studios-Pro',
    titleFr: 'Logiciel Plan de Maison 2D/3D & Architecture Gratuit en Ligne | Studios-Pro',
    descEn: 'Draw 2D house floor plans, place walls, doors, windows, and furniture, and preview interactive 3D rooms right in your browser with Architect Pro — free & no install.',
    descFr: 'Dessinez des plans de maison 2D, placez murs, portes, fenêtres et meubles, et visualisez vos pièces en 3D interactive dans le navigateur avec Architect Pro — gratuit.',
    h1En: 'Free Online 2D/3D Floor Plan & House Architecture Studio',
    h1Fr: 'Studio Gratuit de Plan de Maison 2D/3D & Architecture en Ligne',
    featureEn: 'Interactive 2D drafting & real-time 3D architectural visualization, room measurements, walls/openings placement, interior layout tools, and instant browser access on Windows, Mac, and iPad.',
    featureFr: 'Dessin 2D interactif et visualisation architecturale 3D en temps réel, mesures de pièces, placement murs/ouvertures, aménagement intérieur et accès instantané sans installation.'
  },
  {
    id: '3d-building-interior-architecture-cad',
    ref: 'desp',
    ogImage: 'https://studios-pro.com/og_design_pro_studio.jpg',
    titleEn: 'Design Pro v4 — Split-Screen 2D Floor Plan & 3D PBR CAD | Studios-Pro',
    titleFr: 'Design Pro v4 — Plan CAO 2D & Architecture Intérieure 3D PBR | Studios-Pro',
    descEn: 'Draw magnetic 2D floor plans and design split-screen 3D PBR interiors in Design Pro Studio v4 with smart openings, live sun shadows, m² quotes & 1:1 WebAR.',
    descFr: 'Tracez des plans 2D magnétiques et aménagez vos intérieurs 3D PBR en écran scindé dans Design Pro v4 avec portes/fenêtres, soleil temps réel, devis m² et WebAR 1:1.',
    h1En: 'Online 2D Floor Plan & 3D PBR Interior Architecture CAD Studio',
    h1Fr: 'Studio CAO Plan 2D & Architecture Intérieure 3D PBR en Ligne',
    featureEn: 'Synchronized Split-Screen 2D CAD + 3D PBR viewport, magnetic wall & grid snapping, ergonomic clearance rings, day/night sun shadows, BOM cost quoting, GLB/STL/SVG export, and 1:1 mobile WebAR.',
    featureFr: 'Vue scindée 2D CAO + 3D PBR synchronisée, accrochage magnétique, zones d\'ergonomie, ombres solaires jour/nuit, devis m², export GLB/STL/SVG et WebAR mobile 1:1.'
  },
  {
    id: 'free-online-dxf-editor-viewer',
    ref: 'dfx',
    titleEn: 'Free Online AutoCAD DXF Editor, Layer Inspector & SVG Converter | Studios-Pro',
    titleFr: 'Éditeur & Visualiseur DXF AutoCAD Gratuit en Ligne + SVG | Studios-Pro',
    descEn: 'Open, inspect, recolor layers, edit vector contours, and convert AutoCAD DXF drawings to SVG, HTML, or laser/CNC G-Code directly in your browser with DFX Studio.',
    descFr: 'Ouvrez, inspectez, recoloriez les calques, éditez les contours vectoriels et convertissez vos plans DXF AutoCAD en SVG, HTML ou G-Code laser/CNC dans le navigateur.',
    h1En: 'Free Online AutoCAD DXF Editor, Layer Viewer & SVG Converter',
    h1Fr: 'Éditeur DXF AutoCAD Gratuit en Ligne, Calques & Conversion SVG',
    featureEn: 'Precision CAD DXF parsing, multi-layer visibility & color controls, millimeter scaling grid, vector cleanup, and direct export to SVG, DXF, HTML, and CNC G-Code.',
    featureFr: 'Lecture précise des fichiers CAO DXF, gestion des calques et couleurs, grille millimétrée, nettoyage vectoriel et export direct vers SVG, DXF, HTML et G-Code CNC.'
  },
  {
    id: 'ai-vector-drawing-logo-3d-extruder',
    ref: 'artgen',
    titleEn: 'Free Online Vector Drawing, AI Logo Creator & 3D STL Extruder | Studios-Pro',
    titleFr: 'Studio Dessin Vectoriel, Logo IA & Extrusion 3D STL Gratuit | Studios-Pro',
    descEn: 'Create vector drawings, brand logos, and 45+ stylized illustrations with 35+ vector tools in ArtGen Studio. Export clean SVG, DXF, or 3D relief STL/OBJ/GLB models.',
    descFr: 'Créez des dessins vectoriels, logos de marque et illustrations dans 45+ styles avec 35+ outils dans ArtGen Studio. Exportez en SVG, DXF ou bas-relief 3D STL/OBJ/GLB.',
    h1En: 'Online Vector Drawing Studio, AI Logo Maker & 3D Relief Extruder',
    h1Fr: 'Studio de Dessin Vectoriel, Créateur de Logos IA & Relief 3D',
    featureEn: '35+ browser vector drawing tools, 45+ generative art & logo styles, DXF layer recoloring, instant 2D-to-3D relief extrusion to STL/OBJ/GLB, and 100% local privacy.',
    featureFr: '35+ outils de dessin vectoriel dans le navigateur, 45+ styles artistiques et logos, recoloration DXF, extrusion 2D vers relief 3D STL/OBJ/GLB et confidentialité 100 % locale.'
  },
  {
    id: 'online-3d-music-composer-visualizer',
    ref: 'musc',
    titleEn: 'Free Browser 4D Music Composer, Synth & 3D Audio Visualizer | Studios-Pro',
    titleFr: 'Compositeur Musique 4D, Synthé & Visualiseur Audio 3D Gratuit | Studios-Pro',
    descEn: 'Compose beats and melodies online with a polyphonic Web Audio synthesizer, loop sequencer, real-time 3D audio-reactive visualizers, and WAV / video export.',
    descFr: 'Composez musiques et rythmes en ligne avec synthétiseur polyphonique Web Audio, séquenceur de boucles, visualiseurs 3D réactifs au son et export WAV / vidéo.',
    h1En: 'Free Online 4D Music Composer, Browser Synth & 3D Visualizer',
    h1Fr: 'Compositeur de Musique 4D, Synthétiseur & Visualiseur 3D Gratuit',
    featureEn: 'Zero-latency Web Audio polyphonic synth, multi-track beat & loop sequencer, real-time 3D/4D reactive particle & geometry visualizers, plus WAV audio & video capture.',
    featureFr: 'Synthétiseur polyphonique Web Audio sans latence, séquenceur multi-pistes, visualiseurs 3D/4D réactifs en temps réel et capture audio WAV et vidéo.'
  },
  {
    id: 'mechanical-gearbox-horology-cad-generator',
    ref: 'mechgen',
    titleEn: 'Free Parametric Mechanical Gear, Gearbox & Horology CAD (DXF/STL) | Studios-Pro',
    titleFr: 'Générateur Mécanique d\'Engrenages & Horlogerie CAO (DXF/STL) | Studios-Pro',
    descEn: 'Engineer involute spur gears, planetary gearboxes, sprockets, and 3D mechanical watch mechanisms in your browser. Export exact millimeter DXF, SVG, and 3D STL.',
    descFr: 'Concevez engrenages à développante, réducteurs planétaires, pignons et mécanismes horlogers 3D dans le navigateur. Export millimétré DXF, SVG et STL 3D.',
    h1En: 'Parametric Mechanical Gear, Planetary Gearbox & Horology CAD',
    h1Fr: 'CAO Mécanique : Engrenages, Planétaires & Horlogerie (DXF/STL)',
    featureEn: 'Exact involute tooth geometry, configurable module/pitch/pressure angle/backlash, planetary gear sets, laser-ready DXF/SVG profiles, and watertight 3D printable STL meshes.',
    featureFr: 'Géométrie exacte à développante de cercle, module/pas/jeu réglables, trains planétaires, profils DXF/SVG prêts pour découpe laser et maillages STL étanches.'
  },
  {
    id: '3d-parametric-scripting-cad-ide',
    ref: 'scripting',
    titleEn: 'Free Online JavaScript 3D Parametric CAD Scripting IDE | Studios-Pro',
    titleFr: 'IDE Scripting CAO 3D Paramétrique JavaScript Gratuit | Studios-Pro',
    descEn: 'Code parametric 3D models live in JavaScript with real-time CSG booleans, interactive parameter sliders, collaborative rooms, and STL, OBJ, GLB & WebAR export.',
    descFr: 'Programmez des modèles 3D paramétriques en JavaScript avec opérations booléennes CSG temps réel, curseurs dynamiques, salles collaboratives et export STL/OBJ/GLB/AR.',
    h1En: 'Online JavaScript 3D Parametric CAD Scripting IDE (CSG & STL)',
    h1Fr: 'IDE Scripting CAO 3D Paramétrique JavaScript (CSG & STL)',
    featureEn: 'Real-time Three.js parametric code editor, boolean CSG union/subtract/intersect, auto-generated UI sliders, multi-user live rooms, and direct STL/OBJ/GLB/AR output.',
    featureFr: 'Éditeur de code paramétrique Three.js en direct, opérations booléennes CSG, curseurs générés automatiquement, salles collaboratives et export STL/OBJ/GLB/AR.'
  },
  {
    id: '4d-hypercube-polytope-sculpture-studio',
    ref: 'figb',
    titleEn: 'Free 4D Hypercube, Tesseract & Photo-to-4D Sculpture Studio | Studios-Pro',
    titleFr: 'Studio 4D Hypercube, Tesseract & Sculpture Photo-4D Gratuit | Studios-Pro',
    descEn: 'Explore real 4D geometry (Tesseract, 16-Cell, 24-Cell, 120-Cell), slice W-hyperplanes, sculpt Photo-to-4D forms, and export 3D printable STL, OBJ, GLB & WebAR.',
    descFr: 'Explorez la géométrie 4D réelle (Tesseract, 16-Cell, 24-Cell, 120-Cell), coupez les hyperplans W, créez des sculptures Photo-4D et exportez en STL, OBJ, GLB & WebAR.',
    h1En: 'Free 4D Hypercube, Polytope & Photo-to-4D Sculpture Studio',
    h1Fr: 'Studio de Sculptures 4D, Hypercube & Polytopes en Ligne',
    featureEn: 'True 4D rotation matrices (XW/YW/ZW), mathematical regular polytopes, 3D hyperplane slicing, Photo-to-4D artistic extrusion, and watertight STL/OBJ/GLB/Video export.',
    featureFr: 'Matrices de rotation 4D réelles (XW/YW/ZW), polytopes réguliers mathématiques, coupes d\'hyperplan 3D, extrusion Photo-4D et export STL/OBJ/GLB/Vidéo.'
  }
];

const comparisons = [
  {
    id: 'free-alternative-to-meshmixer',
    targetSoftware: 'Autodesk Meshmixer',
    ref: 's3dviewer',
    titleEn: 'Best Free Online Alternative to Autodesk Meshmixer | Studios-Pro',
    titleFr: 'Meilleure Alternative Gratuite en Ligne à Autodesk Meshmixer | Studios-Pro',
    descEn: 'Looking for a free Autodesk Meshmixer alternative? Studios-Pro lets you inspect, slice, transform, convert, and export 3D STL/OBJ models in your browser without downloads.',
    descFr: 'Vous cherchez une alternative gratuite à Meshmixer ? Studios-Pro vous permet d\'inspecter, découper, convertir et exporter des fichiers 3D STL/OBJ en ligne sans installation.',
    h1En: 'Best Free Online Alternative to Autodesk Meshmixer',
    h1Fr: 'Meilleure Alternative Gratuite en Ligne à Autodesk Meshmixer',
    leadEn: 'Inspect, measure, repair, convert, and slice 3D models directly in your browser on Windows, Mac, iPad, and Chromebook.',
    leadFr: 'Inspectez, mesurez, réparez, convertissez et découpez des modèles 3D directement dans votre navigateur sur Windows, Mac, iPad et Chromebook.',
    table: [
      { featureEn: 'Installation Required', featureFr: 'Installation Requise', us: 'No (100% In-Browser)', competitor: 'Yes (Desktop Software)' },
      { featureEn: 'Cross-Platform (Mac, iPad, Chromebook)', featureFr: 'Multiplateforme (Mac, iPad, Chromebook)', us: 'Full Support', competitor: 'Windows Only / Legacy Mac' },
      { featureEn: 'Active Updates & Modern WebGL', featureFr: 'Mises à jour actives & WebGL moderne', us: 'Active (2026)', competitor: 'Discontinued / Deprecated' },
      { featureEn: 'Standalone Interactive HTML Export', featureFr: 'Export HTML interactif autonome', us: 'Included', competitor: 'No' },
      { featureEn: 'AI Depth Maps & Relief Exporter', featureFr: 'Habillement de relief IA & Cartes de profondeur', us: 'Included', competitor: 'No' }
    ]
  },
  {
    id: 'free-online-tinkercad-alternative',
    targetSoftware: 'Autodesk Tinkercad',
    ref: 'spro',
    titleEn: 'Free Online Tinkercad Alternative for Advanced 3D & CNC Design | Studios-Pro',
    titleFr: 'Alternative Gratuite à Tinkercad pour la Modélisation 3D & CNC | Studios-Pro',
    descEn: 'A fast, powerful browser-based alternative to Tinkercad with advanced procedural tools, AI relief generators, DXF vector CAD, and CNC toolpath export.',
    descFr: 'Une alternative puissante à Tinkercad dans le navigateur avec générateurs procéduraux, relief IA, CAO vectorielle DXF et export CNC.',
    h1En: 'Free Online Tinkercad Alternative for 3D & CNC Creators',
    h1Fr: 'Alternative Gratuite à Tinkercad pour Créateurs 3D & CNC',
    leadEn: 'Go beyond basic geometric shapes with AI depth maps, procedural gear generators, parametric boxes, and laser CNC exports.',
    leadFr: 'Allez au-delà des formes basiques avec les reliefs IA, générateurs d\'engrenages, boîtes paramétriques et exports CNC laser.',
    table: [
      { featureEn: 'No Account Required for Instant Use', featureFr: 'Aucun compte requis pour utilisation immédiate', us: 'Yes (Zero Barrier)', competitor: 'No (Mandatory Account)' },
      { featureEn: 'AI-Powered 2D to 3D Relief', featureFr: 'Conversion 2D en Relief 3D par IA', us: 'Included', competitor: 'No' },
      { featureEn: 'Parametric Mechanical Gear Studio', featureFr: 'Studio d\'engrenages mécaniques paramétriques', us: 'Included', competitor: 'No' },
      { featureEn: 'CNC G-Code Toolpath Generation', featureFr: 'Génération de parcours G-Code CNC', us: 'Included', competitor: 'No' },
      { featureEn: 'Interactive AR Phone Projection', featureFr: 'Projection Réalité Augmentée sur Mobile', us: 'Included', competitor: 'Limited' }
    ]
  },
  {
    id: 'vectric-aspire-free-alternative-browser',
    targetSoftware: 'Vectric Aspire',
    ref: 'depth-maps',
    titleEn: 'Free Browser Alternative to Vectric Aspire for 3D CNC Relief | Studios-Pro',
    titleFr: 'Alternative Gratuite à Vectric Aspire pour Relief CNC 3D | Studios-Pro',
    descEn: 'Create stunning 3D reliefs and wood carving STL meshes directly in your web browser without paying thousands of dollars for expensive desktop CAM software.',
    descFr: 'Créez des bas-reliefs 3D et maillages STL pour sculpture sur bois CNC directement dans votre navigateur sans logiciel coûteux.',
    h1En: 'Free In-Browser Alternative to Vectric Aspire for CNC Relief',
    h1Fr: 'Alternative Gratuite en Ligne à Vectric Aspire pour Relief CNC',
    leadEn: 'Turn photographs and illustrations into high-precision 3D CNC relief models and clean DXF contours in seconds.',
    leadFr: 'Transformez photographies et illustrations en modèles de relief 3D CNC et contours DXF nets en quelques secondes.',
    table: [
      { featureEn: 'Software License Cost', featureFr: 'Coût de la licence', us: 'Free / $0', competitor: '$1,995+ USD' },
      { featureEn: 'Hardware Requirement', featureFr: 'Configuration matérielle requise', us: 'Any Browser / Laptop', competitor: 'High-end Windows PC' },
      { featureEn: 'AI Monocular Depth Estimation', featureFr: 'Estimation de profondeur IA monoculaire', us: 'Automatic AI Engine', competitor: 'Manual Sculpting' },
      { featureEn: 'Export Formats', featureFr: 'Formats d\'export', us: 'STL, OBJ, GLB, DXF, SVG, G-Code', competitor: 'Proprietary / STL / G-Code' },
      { featureEn: 'Instant Web Preview & 3D Lighting', featureFr: 'Aperçu web instantané et éclairage 3D', us: 'Real-time WebGL', competitor: 'Offline Rendering' }
    ]
  },
  {
    id: 'lightburn-free-dxf-alternative',
    targetSoftware: 'LightBurn Laser Software',
    ref: 'vcnc',
    titleEn: 'Free Online LightBurn Alternative for Photo to Laser DXF | Studios-Pro',
    titleFr: 'Alternative Gratuite en Ligne à LightBurn pour Laser DXF | Studios-Pro',
    descEn: 'Convert photos and vector artwork into clean laser cutter DXF files and GRBL G-Code toolpaths online with no software installation or paid license required.',
    descFr: 'Convertissez des photos et graphiques en fichiers DXF et parcours G-Code GRBL pour découpe laser en ligne sans licence payante.',
    h1En: 'Free Online LightBurn Alternative for Laser Cutters',
    h1Fr: 'Alternative Gratuite en Ligne à LightBurn pour Découpe Laser',
    leadEn: 'Prepare vector paths, trace bitmaps to DXF, and generate laser engraving G-Code directly in your web browser.',
    leadFr: 'Préparez des tracés vectoriels, vectorisez des images en DXF et générez du G-Code pour laser directement dans le navigateur.',
    table: [
      { featureEn: 'Price / License', featureFr: 'Prix / Licence', us: 'Free to use', competitor: '$60 - $150/year' },
      { featureEn: 'In-Browser Cloud / Mobile Access', featureFr: 'Accès navigateur / Mobile / Tablette', us: '100% Web Based', competitor: 'Desktop App Only' },
      { featureEn: 'SVG to DXF Scaling & Offset', featureFr: 'Mise à l\'échelle & Décalage SVG vers DXF', us: 'Instant Precision', competitor: 'Manual Setup' },
      { featureEn: 'Finger Joint Box Generator', featureFr: 'Générateur de boîtes à encoches intégré', us: 'Built-in Maker Studio', competitor: 'External Plugin' },
      { featureEn: 'No Dongle or Key Verification', featureFr: 'Aucune clé d\'activation requise', us: 'Instant Access', competitor: 'Hardware/Online License Key' }
    ]
  },
  {
    id: 'photoshop-3d-relief-alternative',
    targetSoftware: 'Adobe Photoshop 3D Features',
    ref: 'depth-maps',
    titleEn: 'Free Alternative to Photoshop 3D for Depth Maps & STL Extrusion | Studios-Pro',
    titleFr: 'Alternative Gratuite à Photoshop 3D pour Cartes de Profondeur & STL | Studios-Pro',
    descEn: 'Since Adobe Photoshop discontinued its 3D features, Studios-Pro is the premier free in-browser replacement for monocular depth maps, normal maps, and 3D relief extrusion.',
    descFr: 'Depuis la suppression de la 3D dans Photoshop, Studios-Pro est le meilleur remplacement gratuit pour cartes de profondeur et bas-relief 3D.',
    h1En: 'Free In-Browser Alternative to Photoshop 3D',
    h1Fr: 'Alternative Gratuite en Ligne aux Fonctions 3D de Photoshop',
    leadEn: 'Extract depth maps, convert 2D canvas drawings to 3D relief STL/OBJ meshes, and inspect shaders in real-time WebGL.',
    leadFr: 'Extrayez des cartes de profondeur, convertissez vos dessins 2D en maillages 3D STL/OBJ et inspectez vos shaders en WebGL.',
    table: [
      { featureEn: '3D Feature Status', featureFr: 'Statut des fonctionnalités 3D', us: 'Fully Active & Evolving', competitor: 'Discontinued by Adobe' },
      { featureEn: 'Cost', featureFr: 'Coût', us: 'Free', competitor: '$22.99/month (Creative Cloud)' },
      { featureEn: '3D Printable STL/OBJ Export', featureFr: 'Export STL/OBJ pour impression 3D', us: 'Direct Watertight Meshes', competitor: 'Removed in recent versions' },
      { featureEn: 'AI Monocular Depth Extraction', featureFr: 'Extraction de profondeur IA', us: 'Built-in Neural Model', competitor: 'Manual Grayscale Painting' },
      { featureEn: 'Real-time WebGL Normal Shader', featureFr: 'Shader de normales WebGL temps réel', us: 'Included', competitor: 'No' }
    ]
  },
  {
    id: 'blender-for-3d-printing-simple-alternative',
    targetSoftware: 'Blender 3D for 3D Printing',
    ref: 's3dviewer',
    titleEn: 'Simple Browser Alternative to Blender for 3D Printing | Studios-Pro',
    titleFr: 'Alternative Simple à Blender dans le Navigateur pour Impression 3D | Studios-Pro',
    descEn: 'Skip the steep Blender learning curve. Inspect, measure, repair, convert, and prepare 3D printing STL models directly in your web browser in seconds.',
    descFr: 'Évitez la courbe d\'apprentissage complexe de Blender. Inspectez, mesurez, réparez et préparez vos modèles 3D STL directement dans le navigateur.',
    h1En: 'Simple Browser Alternative to Blender for 3D Printing',
    h1Fr: 'Alternative Simple à Blender pour l\'Impression 3D en Ligne',
    leadEn: 'Everything you need to view, measure, slice, and convert 3D print files without 1,000 complicated menus.',
    leadFr: 'Tout ce dont vous avez besoin pour visualiser, mesurer, découper et convertir vos fichiers 3D sans menus complexes.',
    table: [
      { featureEn: 'Learning Curve', featureFr: 'Courbe d\'apprentissage', us: '0 Minutes (Instant Intuitive)', competitor: 'Weeks / Months' },
      { featureEn: 'Download Size & Installation', featureFr: 'Taille de téléchargement & Installation', us: '0 MB (Web Browser)', competitor: '500+ MB Download & Install' },
      { featureEn: 'Fast File Inspection & Measurement', featureFr: 'Inspection rapide & Mesure de cotes', us: '1-Click Measurement Grid', competitor: 'Requires Edit Mode setup' },
      { featureEn: 'One-Click Standalone HTML Export', featureFr: 'Export HTML autonome en 1 clic', us: 'Included', competitor: 'Requires Complex Addons' },
      { featureEn: 'AR Mobile Preview for Clients', featureFr: 'Aperçu Réalité Augmentée pour clients', us: 'Built-in WebAR', competitor: 'Not Available' }
    ]
  },
  {
    id: 'sketchfab-free-alternative-ar-viewer',
    targetSoftware: 'Sketchfab',
    ref: 'arviewer',
    titleEn: 'Best Free Sketchfab Alternative for 3D Model AR Viewing | Studios-Pro',
    titleFr: 'Meilleure Alternative Gratuite à Sketchfab pour Visualisation AR 3D | Studios-Pro',
    descEn: 'Looking for a free Sketchfab alternative to view and share 3D models in Augmented Reality without limits or subscriptions? Studios-Pro AR Viewer offers instant WebXR projection and private client-side viewing.',
    descFr: 'Vous cherchez une alternative gratuite à Sketchfab pour visualiser et partager des modèles 3D en Réalité Augmentée sans abonnement ? Studios-Pro AR Viewer offre une projection WebXR instantanée.',
    h1En: 'Best Free Sketchfab Alternative for 3D & AR Model Viewing',
    h1Fr: 'Meilleure Alternative Gratuite à Sketchfab pour la Réalité Augmentée',
    leadEn: 'View STL, OBJ, and GLB files in 3D and project them directly into physical spaces using Augmented Reality with zero registration, zero fees, and 100% privacy.',
    leadFr: 'Visualisez vos fichiers STL, OBJ et GLB en 3D et projetez-les directement dans votre espace physique en Réalité Augmentée sans inscription et gratuitement.',
    table: [
      { featureEn: 'AR Phone Projection', featureFr: 'Projection Réalité Augmentée sur Mobile', us: 'Free & Instant (QR Code WebXR)', competitor: 'Paid / Limited on Free Plan' },
      { featureEn: 'File Size & Upload Limits', featureFr: 'Limites de taille et de téléchargement', us: 'Unlimited Client-Side', competitor: 'Monthly Upload Quotas' },
      { featureEn: 'Account Registration Required', featureFr: 'Création de compte obligatoire', us: 'No (Instant Guest Access)', competitor: 'Mandatory Account Required' },
      { featureEn: 'Data Privacy & Local Processing', featureFr: 'Confidentialité des données & Traitement local', us: '100% In-Browser Privacy', competitor: 'Cloud Hosted Models' },
      { featureEn: 'Direct STL / OBJ Support', featureFr: 'Support direct des fichiers STL / OBJ', us: 'Native Auto-Conversion to AR', competitor: 'Requires GLTF / Blender Prep' }
    ]
  },
  {
    id: 'free-alternative-to-hueforge',
    targetSoftware: 'HueForge',
    ref: 'filament-painting-studio',
    titleEn: 'Best Free Online Alternative to HueForge | Filament Painting Studio | Studios-Pro',
    titleFr: 'Meilleure Alternative Gratuite en Ligne à HueForge | Filament Painting Studio | Studios-Pro',
    descEn: 'Looking for a browser-based alternative to HueForge? Studios-Pro combines Kubelka-Munk TD physics, Smartphone Camera TD Calibration, My Spool Rack (.hfp import), CMYW color lithophanes, and native Bambu/Orca auto-swap 3MF export.',
    descFr: 'Vous cherchez une alternative en ligne à HueForge ? Studios-Pro combine physique TD Kubelka-Munk, Caméra TD smartphone, Mon Rack (.hfp), lithophanies CMYW et export 3MF auto-swap Bambu/Orca.',
    h1En: 'Best Free Online Alternative to HueForge',
    h1Fr: 'Meilleure Alternative Gratuite en Ligne à HueForge',
    leadEn: 'Create photorealistic multi-color filament paintings & CMYW color lithophanes right in your browser with Linear-RGB Kubelka-Munk TD optics, free Camera TD Auto-Calibration, 250+ spools + .hfp import, ΔE2000 fidelity heatmap, interlocking wall murals, 4K Etsy mockups, and native Bambu/Orca auto-swap 3MF export.',
    leadFr: 'Créez des peintures de filaments multi-couleurs photoréalistes et lithophanies CMYW dans votre navigateur avec optique Kubelka-Munk TD, calibration Caméra TD gratuite, 250+ bobines + import .hfp, carte ΔE2000, fresques emboîtables, mockups 4K et export 3MF auto-swap Bambu/Orca.',
    ogImage: 'https://studios-pro.com/og_filament_painting_studio.jpg',
    table: [
      { featureEn: 'Zero Installation (Windows, Mac, iPad, Chromebook)', featureFr: 'Zéro installation (Windows, Mac, iPad, Chromebook)', us: '100% In-Browser WebGL + Web Workers', competitor: 'Desktop App Download Required' },
      { featureEn: 'Smartphone Camera TD Auto-Calibrator', featureFr: 'Auto-Calibrateur Caméra TD Smartphone', us: 'Included Free (Zero $50 TD-1 Hardware)', competitor: 'Requires External TD-1 Hardware / Manual' },
      { featureEn: 'My Spool Rack + "Print With What I Own" Solver', featureFr: 'Mon Rack de Bobines + Solveur ΔE2000 Personnel', us: '250+ Spools + .hfp / CSV / JSON Import', competitor: 'Owned Library Only (No Web Sync)' },
      { featureEn: 'Native Bambu Studio / OrcaSlicer Auto-Swap 3MF', featureFr: 'Export 3MF Auto-Swap Bambu Studio / OrcaSlicer', us: 'Embedded AMS/M600 G-code + DEFLATE 3MF', competitor: 'STL + Manual Swap Instructions' },
      { featureEn: 'Real-Time Optical Engine & ΔE2000 Fidelity Heatmap', featureFr: 'Moteur Optique & Carte de Fidélité ΔE2000', us: 'Linear-RGB Kubelka-Munk + Click Gamut Advisor', competitor: 'Optical Preview Only' },
      { featureEn: 'CMYW 4-Spool Color Lithophanes & Curved Lamps', featureFr: 'Lithophanies Couleur CMYW & Lampes Courbées', us: 'Built-In Backlit LED Shader + 360° Lamps', competitor: 'Flat Paintings Only' },
      { featureEn: '4K Studio Gallery Mockups & Standalone 3D HTML Proof', featureFr: 'Mockups Galerie 4K & Aperçu 3D HTML Autonome', us: 'Included (Wall/Desk/LED/Etsy + WebGL HTML)', competitor: 'No' }
    ]
  },
  {
    id: 'free-alternative-to-bambu-studio-color-painting',
    targetSoftware: 'Desktop 3MF Color Slicers',
    ref: 'painter',
    titleEn: 'Free Online Multi-Color 3MF Painter for Bambu Lab AMS & OrcaSlicer | Studios-Pro',
    titleFr: 'Colorateur 3MF Multi-Couleurs en Ligne Gratuit pour Bambu Lab AMS & OrcaSlicer | Studios-Pro',
    descEn: 'Paint STL and 3MF models directly in your browser on PC, Mac, iPad, or phone with AI Auto-Color, smart fill, and layer bands. Export multi-part 3MF for Bambu Studio and OrcaSlicer.',
    descFr: 'Peignez vos modèles STL et 3MF directement dans le navigateur sur PC, Mac, iPad ou mobile avec IA Auto-Color et exportez en 3MF multi-pièces pour Bambu Studio et OrcaSlicer.',
    h1En: 'Best Free Browser Multi-Color 3MF Painter for Bambu AMS & OrcaSlicer',
    h1Fr: 'Meilleur Colorateur 3MF Multi-Couleurs en Ligne pour Bambu AMS & OrcaSlicer',
    leadEn: 'Colorize single-color STL files into multi-color 3MF print projects anywhere—even on mobile phones and tablets—with 1-click AI anatomical auto-painting and purge waste estimation.',
    leadFr: 'Transformez vos fichiers STL monochromes en projets 3MF multi-couleurs partout — même sur téléphone et tablette — avec peinture IA automatique en 1 clic et calcul de purge.',
    table: [
      { featureEn: 'Works on Mobile Phone, iPad & Chromebook', featureFr: 'Fonctionne sur Téléphone, iPad & Chromebook', us: 'Yes (Full Touch & Orbit UI)', competitor: 'No (Desktop Only)' },
      { featureEn: '1-Click AI Anatomical Auto-Paint', featureFr: 'Peinture IA anatomique en 1 clic', us: 'Included (Eyes, Relief, Cavities, Base)', competitor: 'Manual Painting Only' },
      { featureEn: 'Zero Software Installation', featureFr: 'Aucune installation requise', us: '100% Instant Web Browser', competitor: 'Heavy Desktop Installer' },
      { featureEn: 'Multi-Part AMS 3MF Export', featureFr: 'Export 3MF Multi-Pièces pour AMS', us: 'Native Sub-Mesh 3MF Packaging', competitor: 'Supported' },
      { featureEn: 'Real-Time Filament Purge Waste Calculator', featureFr: 'Calculateur de purge de filament en direct', us: 'Instant Gram & Swap Estimate', competitor: 'Requires Full G-Code Slice' }
    ]
  },
  {
    id: 'free-photo-to-3d-relief-sculptok-itslitho-alternative',
    targetSoftware: 'SculptOK & ItsLitho',
    ref: 'n3d',
    titleEn: 'Best Free Unlimited Alternative to SculptOK & ItsLitho for 3D Relief | Studios-Pro',
    titleFr: 'Meilleure Alternative Gratuite à SculptOK & ItsLitho pour Bas-Relief 3D | Studios-Pro',
    descEn: 'Convert photos into ultra-smooth 3D bas-reliefs, portraits, coins, lithophanes, and animated 4D GLB models in your browser with no credit limits or cloud queues.',
    descFr: 'Convertissez vos photos en bas-reliefs 3D ultra-lisses, portraits, médailles, lithophanies et modèles GLB 4D animés dans le navigateur sans file d\'attente cloud.',
    h1En: 'Best Free In-Browser Alternative to SculptOK & ItsLitho',
    h1Fr: 'Meilleure Alternative Gratuite en Ligne à SculptOK & ItsLitho',
    leadEn: 'Generate professional 3D portrait bas-reliefs, lithophanes, embossed coins, and 60 FPS animated 4D GLB holograms locally on your GPU with full RGB photo color baking.',
    leadFr: 'Générez des bas-reliefs de portraits 3D, lithophanies, pièces gravées et hologrammes GLB 4D animés à 60 FPS localement sur votre GPU avec couleurs photo RVB.',
    table: [
      { featureEn: 'Subscription / Credit Coins Required', featureFr: 'Abonnement ou crédits requis', us: 'Free Tier Included ($0)', competitor: 'Paid Credits per Image ($9 - $29/mo)' },
      { featureEn: 'Multi-Scale Anti-Spike Bas-Relief Engine', featureFr: 'Moteur bas-relief multi-échelle sans pics', us: 'Gaussian Macro + Clamped Micro Detail', competitor: 'Cloud AI / Basic Heightmap' },
      { featureEn: 'Animated 4D GLB & 60 FPS Video Export', featureFr: 'Export GLB 4D Animé & Vidéo 60 FPS', us: '5 Live 4D Animations + MP4/WebM Recorder', competitor: 'Static STL Only' },
      { featureEn: 'True RGB Photo Vertex Color Baking', featureFr: 'Couleurs photo RVB réelles par sommet', us: 'Full Color 3D & 4D Mesh', competitor: 'Grayscale Only' },
      { featureEn: '100% Private Local GPU Processing', featureFr: 'Traitement GPU 100% local et privé', us: 'Files Never Leave Your Device', competitor: 'Uploaded to Remote Servers' }
    ]
  },
  {
    id: 'free-alternative-to-heroforge-meshy-ai',
    targetSoftware: 'HeroForge & Meshy AI',
    ref: 'avatar',
    ogImage: 'https://studios-pro.com/og_avatar_3d_studio.jpg',
    titleEn: 'Best Free Browser Alternative to HeroForge & Meshy AI for 3D Figurines | Studios-Pro',
    titleFr: 'Meilleure Alternative Gratuite à HeroForge & Meshy AI pour Figurines 3D | Studios-Pro',
    descEn: 'Turn your real face photo into a watertight 3D figurine or medallion with 24 ultra-real models, Z-SLICE, Time-Lapse AMS .WEBM & Bambu 3MF/STL — zero cloud upload.',
    descFr: 'Transformez votre photo en figurine 3D étanche ou médaillon avec 24 modèles ultra-réels, coupe Z-SLICE, Time-Lapse AMS .WEBM et export 3MF/STL — zéro cloud.',
    h1En: 'Best Free Browser Alternative to HeroForge & Meshy AI',
    h1Fr: 'Meilleure Alternative Gratuite en Ligne à HeroForge & Meshy AI',
    leadEn: 'Sculpt real face likenesses from your own photo onto 24 ultra-real models with Live Camera/AI Sculpting, Studio Relighting, Z-SLICE inspection, Time-Lapse .WEBM video, Couple/Family dioramas & 0-open-edge 3MF/STL.',
    leadFr: 'Sculptez un vrai visage depuis votre photo sur 24 modèles ultra-réalistes avec sculpture Caméra/IA, ré-éclairage Studio, coupe Z-SLICE, vidéo Time-Lapse .WEBM et export 3MF/STL étanche.',
    table: [
      { featureEn: 'Real Face Likeness from Your Own Photo', featureFr: 'Vrai visage sculpté depuis votre photo', us: 'Included (478-Point Local Mesh)', competitor: 'Stylized Presets or Unpredictable AI' },
      { featureEn: 'Watertight 0-Open-Edge 3D Print Output', featureFr: 'Maillage étanche 0 arête ouverte prêt à imprimer', us: 'Verified Watertight STL & Bambu 3MF', competitor: 'Paid STL ($7.99/model) or Broken AI Mesh' },
      { featureEn: 'Couple, Family, Cake Topper & Medallion Modes', featureFr: 'Modes Couple, Famille, Cake Topper & Médaillon', us: 'All Included in One Studio', competitor: 'Single Character Only' },
      { featureEn: '1-Click Multi-Color 3MF Painter & Mobile WebAR', featureFr: 'Transfert 1-clic Peinture 3MF & WebAR mobile', us: 'Built-In Seamless Handoff', competitor: 'Not Available' },
      { featureEn: '100% Local Privacy (Photos Never Uploaded)', featureFr: 'Confidentialité 100 % locale (zéro cloud)', us: 'Runs Locally in Browser', competitor: 'Cloud Account & Server Processing' }
    ]
  },
  {
    id: 'free-alternative-to-planner-5d-sweet-home-3d',
    targetSoftware: 'Planner 5D & Sweet Home 3D',
    ref: 'arp1',
    titleEn: 'Free Browser Alternative to Planner 5D & Sweet Home 3D | Studios-Pro',
    titleFr: 'Alternative Gratuite en Ligne à Planner 5D & Sweet Home 3D | Studios-Pro',
    descEn: 'Create 2D house floor plans and interactive 3D architectural layouts right in your browser with Architect Pro 1 & 2 — no heavy download or paywalled catalog.',
    descFr: 'Créez des plans de maison 2D et vues architecturales 3D interactives directement dans le navigateur avec Architect Pro 1 & 2 — sans installation lourde.',
    h1En: 'Free Browser Alternative to Planner 5D & Sweet Home 3D',
    h1Fr: 'Alternative Gratuite en Ligne à Planner 5D & Sweet Home 3D',
    leadEn: 'Draft architectural floor plans, visualize 3D building structures, and pair them with 28+ integrated CAD, DXF, 3D printing, and WebAR studios in one browser tab.',
    leadFr: 'Dessinez des plans d\'architecture, visualisez vos bâtiments en 3D et combinez-les avec 28+ studios CAO, DXF, impression 3D et WebAR dans un seul onglet.',
    table: [
      { featureEn: 'Zero Download or Java Installation', featureFr: 'Zéro téléchargement ni installation Java', us: '100% Instant WebGL Browser', competitor: 'Desktop Install or Heavy App' },
      { featureEn: '2D Floor Plan + 3D Architectural Preview', featureFr: 'Plan 2D + Aperçu Architectural 3D', us: 'Architect Pro 1 & 2 + Design Pro', competitor: 'Supported' },
      { featureEn: 'Integrated DXF/SVG, 3D Print & WebAR Suite', featureFr: 'Suite DXF/SVG, Impression 3D & WebAR intégrée', us: '28+ Studios Included', competitor: 'Floorplan Only' },
      { featureEn: 'Transparent Pricing (Free Tier + $10/mo All-Access)', featureFr: 'Tarif transparent (Gratuit + 10 $/mois tout inclus)', us: 'No Locked Furniture Micro-Paywalls', competitor: '$19.99–$59.99/mo Subscriptions' },
      { featureEn: 'Local Client-Side Privacy', featureFr: 'Confidentialité locale côté client', us: 'Plans Stay on Your Device', competitor: 'Cloud Storage Required' }
    ]
  },
  {
    id: 'free-alternative-to-autocad-qcad-dxf-online',
    targetSoftware: 'AutoCAD & QCAD',
    ref: 'dfx',
    titleEn: 'Free Online Alternative to AutoCAD & QCAD for DXF & SVG | Studios-Pro',
    titleFr: 'Alternative Gratuite en Ligne à AutoCAD & QCAD pour DXF & SVG | Studios-Pro',
    descEn: 'Open, inspect, edit layers, and convert DXF & SVG blueprints to laser/CNC G-Code or 3D STL directly in your web browser without expensive CAD licenses.',
    descFr: 'Ouvrez, inspectez, modifiez les calques et convertissez vos plans DXF & SVG en G-Code laser/CNC ou STL 3D dans le navigateur sans licence CAO coûteuse.',
    h1En: 'Free Online Alternative to AutoCAD & QCAD for DXF/SVG CAD',
    h1Fr: 'Alternative Gratuite en Ligne à AutoCAD & QCAD pour DXF/SVG',
    leadEn: 'Inspect multi-layer AutoCAD DXF drawings, recolor vector paths, trace PNG/JPG to SVG/DXF, and generate machine G-Code instantly on Windows, Mac, Linux, or Chromebook.',
    leadFr: 'Inspectez des plans DXF AutoCAD multi-calques, recoloriez les vecteurs, tracez vos images en SVG/DXF et générez le G-Code machine sur Windows, Mac, Linux ou Chromebook.',
    table: [
      { featureEn: 'Annual Software License Cost', featureFr: 'Coût annuel de licence', us: 'Free Tier / $10/mo Optional Pro', competitor: '$2,000+/yr (AutoCAD) or Paid Addons' },
      { featureEn: 'Instant Browser Access (Zero Install)', featureFr: 'Accès navigateur instantané (0 installation)', us: 'Opens in 1 Second in Any Browser', competitor: 'Multi-GB Desktop Installation' },
      { featureEn: 'DXF ↔ SVG ↔ G-Code ↔ 3D STL Workflow', featureFr: 'Flux DXF ↔ SVG ↔ G-Code ↔ STL 3D', us: 'Built-In (DFX + Vector CNC + ArtGen)', competitor: 'Requires Multiple Plugins/CAM Tools' },
      { featureEn: 'Parametric Gears & Laser Box Generators', featureFr: 'Générateurs d\'Engrenages & Boîtes Laser', us: 'Built-In (Mech Gen Pro & Maker 7)', competitor: 'Manual Drafting Required' },
      { featureEn: '100% Private Local CAD Processing', featureFr: 'Traitement CAO 100 % privé et local', us: 'Blueprints Never Leave Browser', competitor: 'Cloud Telemetry / Account Lock' }
    ]
  }
];

const cardPages = [
  {
    id: 'pokemon-card-maker',
    ref: 'n3d',
    titleEn: 'Free Online Custom Pokémon Card Maker & 3D Generator | Studios-Pro',
    titleFr: 'Générateur de Cartes Pokémon Personnalisées Gratuit 3D | Studios-Pro',
    descEn: 'Create custom printable trading cards with 3D/4D holographic foils, custom photo upload, and A4 print sheets.',
    descFr: 'Créez des cartes de collection personnalisées avec effets holographiques 3D/4D et impression A4.',
    h1En: 'Free Custom Pokémon Card Maker & 3D Foil Generator',
    h1Fr: 'Générateur de Cartes de Collection Personnalisées 3D',
    featureEn: '24K gold foil finishes, 3D kinetic sparkles, real scannable QR codes, and 300 DPI A4 print export.',
    featureFr: 'Finition feuille d\'or 24K, étincelles 3D, codes QR scannables et export d\'impression A4 300 DPI.'
  },
  {
    id: 'custom-3d-card-generator',
    ref: 'n3d',
    titleEn: 'Free Printable 3D/4D Physical Card Creator | Studios-Pro',
    titleFr: 'Créateur de Cartes Physique 3D/4D Imprimables Gratuit | Studios-Pro',
    descEn: 'Design, preview, and print 3D physical collectible cards with 9-card A4 sheets, duplex alignment, and foil masks.',
    descFr: 'Concevez, prévisualisez et imprimez des cartes 3D physiques avec feuilles A4 et masques de dorure.',
    h1En: 'Free Printable 3D/4D Collectible Card Creator Studio',
    h1Fr: 'Créateur de Cartes 3D Physiques Imprimables Gratuit',
    featureEn: 'Ultra-HD 300 DPI render, 9-card A4 print sheets, mirrored duplex alignment, and commercial foil masks.',
    featureFr: 'Rendu Ultra-HD 300 DPI, feuilles A4 9-cartes, alignement duplex et masques de dorure.'
  }
];

const arViewers = [
  {
    id: 'stl',
    ref: 'arviewer',
    titleEn: 'Free Online STL to AR Viewer | Studios-Pro',
    titleFr: 'Visualiseur STL en AR gratuit en ligne | Studios-Pro',
    descEn: 'Project your STL 3D models in Augmented Reality (AR) directly in your room online. No app download required.',
    descFr: 'Projetez vos modèles 3D STL en Réalité Augmentée (AR) directement dans votre pièce en ligne. Sans télécharger d\'application.',
    h1En: 'Free STL to AR Viewer Online',
    h1Fr: 'Visualiseur STL en Réalité Augmentée Gratuit en Ligne',
    featureEn: 'Instant client-side GLB conversion, QR code mobile transfer, custom color adjustments, and WebAR projection.',
    featureFr: 'Conversion GLB instantanée côté client, transfert QR sur mobile, personnalisation des couleurs et projection WebAR.'
  },
  {
    id: 'obj',
    ref: 'arviewer',
    titleEn: 'Free Online OBJ to AR Viewer | Studios-Pro',
    titleFr: 'Visualiseur OBJ en AR gratuit en ligne | Studios-Pro',
    descEn: 'Load OBJ files, bake custom colors, and instantly preview them in Augmented Reality (AR) on Android and iOS.',
    descFr: 'Chargez des fichiers OBJ, appliquez des couleurs et visualisez-les instantanément en Réalité Augmentée (AR) sur Android et iOS.',
    h1En: 'Free OBJ to AR Viewer Online',
    h1Fr: 'Visualiseur OBJ en Réalité Augmentée Gratuit en Ligne',
    featureEn: 'Instant GLB conversion, customizable material colors, QR code mobile transfer, and mobile WebAR rendering.',
    featureFr: 'Conversion GLB instantanée, couleurs de matériaux personnalisables, transfert mobile par QR code et rendu WebAR mobile.'
  },
  {
    id: 'glb',
    ref: 'arviewer',
    titleEn: 'Free Online GLB/GLTF AR Viewer | Studios-Pro',
    titleFr: 'Visualiseur GLB/GLTF en AR gratuit en ligne | Studios-Pro',
    descEn: 'Open binary GLB and GLTF files and project them directly into your physical space using WebAR technology.',
    descFr: 'Ouvrez des fichiers binaires GLB et GLTF et projetez-les directement dans votre espace physique en WebAR.',
    h1En: 'Free GLB & GLTF AR Viewer Online',
    h1Fr: 'Visualiseur GLB & GLTF en Réalité Augmentée Gratuit',
    featureEn: 'High-fidelity WebAR rendering, neutral and studio lighting presets, auto-rotate toggles, and direct phone scan.',
    featureFr: 'Rendu WebAR haute fidélité, préréglages d\'éclairage neutre et studio, auto-rotation et scan direct.'
  }
];

function writeIfChanged(filePath, content) {
  try {
    if (fs.existsSync(filePath) && fs.readFileSync(filePath, 'utf8') === content) return false;
  } catch (_) {}
  fs.writeFileSync(filePath, content, 'utf8');
  return true;
}

function trimSeo(str, maxLen) {
  const s = String(str || '').replace(/\s+/g, ' ').trim();
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen - 1);
  const sp = cut.lastIndexOf(' ');
  return (sp > maxLen * 0.62 ? cut.slice(0, sp) : cut).replace(/[\s\-|:;,]+$/, '') + '…';
}

function escAttr(str) {
  return String(str || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escJson(str) {
  return String(str || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

const template = (page, sectionPrefix, hasFrMirror = false) => {
  const pagePath = `${sectionPrefix}/${page.id}`;
  const urlEn = `https://studios-pro.com/${pagePath}`;
  const urlFr = `https://studios-pro.com/fr/${pagePath}`;
  const frNavHref = hasFrMirror ? `/fr/${pagePath}` : '/fr/';
  const prof = getDomainProfile(page.ref);
  const ogImg = page.ogImage || prof.ogImage || 'https://studios-pro.com/og_banner.jpg';
  const safeTitle = trimSeo(page.titleEn, 65);
  const safeDesc = trimSeo(page.descEn, 158);
  const hreflangTags = hasFrMirror
    ? `    <link rel="alternate" hreflang="en" href="${urlEn}" />\n    <link rel="alternate" hreflang="fr" href="${urlFr}" />\n    <link rel="alternate" hreflang="x-default" href="${urlEn}" />`
    : '';
  const extraFaqJson = prof.faqExtraEn ? `,\n          {
            "@type": "Question",
            "name": "${escJson(prof.faqExtraEn.q)}",
            "acceptedAnswer": { "@type": "Answer", "text": "${escJson(prof.faqExtraEn.a)}" }
          }` : '';
  const extraFaqHtml = prof.faqExtraEn ? `
            <div class="faq-card" style="background: var(--surface); border: 1px solid rgba(56,189,248,0.18); border-radius: 16px; padding: 24px; margin-top: 16px;">
                <h3 style="margin: 0 0 10px 0; font-size: 1.15rem; color: #38bdf8;">${prof.faqExtraEn.q}</h3>
                <p style="margin: 0; color: var(--muted); font-size: 0.95rem;">${prof.faqExtraEn.a}</p>
            </div>` : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${safeTitle}</title>
    <meta name="description" content="${escAttr(safeDesc)}">
    <link rel="icon" type="image/png" href="/logo_icon_64.png">
    
    <!-- Open Graph / Facebook -->
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="en_US" />${hasFrMirror ? '\n    <meta property="og:locale:alternate" content="fr_FR" />' : ''}
    <meta property="og:url" content="${urlEn}" />
    <meta property="og:title" content="${escAttr(safeTitle)}" />
    <meta property="og:description" content="${escAttr(safeDesc)}" />
    <meta property="og:image" content="${ogImg}" />
    
    <!-- Twitter -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${urlEn}" />
    <meta name="twitter:title" content="${escAttr(safeTitle)}" />
    <meta name="twitter:description" content="${escAttr(safeDesc)}" />
    <meta name="twitter:image" content="${ogImg}" />
    
    <!-- Canonical -->
    <link rel="canonical" href="${urlEn}" />
${hreflangTags}

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;800&display=swap" rel="stylesheet">
    <script defer src="/js/sp-analytics.js"></script>
    <style>
        :root {
            --bg: #05070a;
            --surface: rgba(15, 23, 42, 0.6);
            --accent: #3b82f6;
            --accent-glow: rgba(59, 130, 246, 0.4);
            --text: #f8fafc;
            --muted: #94a3b8;
        }
        body {
            background: var(--bg);
            color: var(--text);
            font-family: 'Outfit', sans-serif;
            margin: 0;
            padding: 0;
            line-height: 1.8;
            overflow-x: hidden;
        }
        .nav {
            padding: 20px 40px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 1px solid rgba(255,255,255,0.08);
            background: rgba(5, 7, 10, 0.8);
            backdrop-filter: blur(12px);
            position: sticky;
            top: 0;
            z-index: 100;
        }
        .logo {
            font-weight: 800;
            font-size: 1.5rem;
            color: white;
            text-decoration: none;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .logo img {
            border-radius: 6px;
        }
        .container {
            max-width: 900px;
            margin: 60px auto;
            padding: 0 24px;
        }
        .hero {
            text-align: center;
            margin-bottom: 50px;
        }
        h1 {
            font-size: 3.2rem;
            margin-bottom: 20px;
            line-height: 1.25;
            font-weight: 800;
            background: linear-gradient(135deg, #00f3ff, #3b82f6, #a855f7);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
        }
        p.subtitle {
            font-size: 1.25rem;
            color: var(--muted);
            max-width: 700px;
            margin: 0 auto 30px auto;
        }
        .dropzone-mockup {
            background: var(--surface);
            border: 2px dashed rgba(59, 130, 246, 0.4);
            border-radius: 24px;
            padding: 60px 40px;
            text-align: center;
            cursor: pointer;
            transition: all 0.3s ease;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
            backdrop-filter: blur(8px);
            margin-bottom: 50px;
        }
        .dropzone-mockup:hover {
            border-color: #00f3ff;
            box-shadow: 0 0 30px rgba(0, 243, 255, 0.15);
            transform: translateY(-2px);
        }
        .dropzone-icon {
            font-size: 3.5rem;
            margin-bottom: 20px;
            color: var(--accent);
            animation: pulse 2s infinite;
        }
        .dropzone-text {
            font-size: 1.2rem;
            font-weight: 600;
            margin-bottom: 10px;
        }
        .dropzone-sub {
            font-size: 0.95rem;
            color: var(--muted);
        }
        .features-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
            gap: 24px;
            margin-top: 60px;
        }
        .feature-card {
            background: var(--surface);
            border: 1px solid rgba(255,255,255,0.06);
            border-radius: 16px;
            padding: 24px;
            backdrop-filter: blur(8px);
        }
        .feature-card h3 {
            font-size: 1.3rem;
            margin-top: 0;
            color: white;
            margin-bottom: 12px;
        }
        .feature-card p {
            color: var(--muted);
            font-size: 1rem;
            margin: 0;
        }
        .cta-container {
            text-align: center;
            margin: 70px 0 30px 0;
            padding: 48px;
            background: linear-gradient(135deg, rgba(59,130,246,0.1), rgba(168,85,247,0.1));
            border-radius: 24px;
            border: 1px solid rgba(59,130,246,0.2);
            box-shadow: 0 20px 50px rgba(0,0,0,0.4);
        }
        .cta-btn {
            display: inline-block;
            background: linear-gradient(135deg, #00f3ff, #3b82f6, #a855f7);
            color: #000;
            padding: 16px 48px;
            border-radius: 50px;
            font-size: 1.25rem;
            font-weight: 800;
            text-decoration: none;
            text-transform: uppercase;
            letter-spacing: 1.5px;
            transition: 0.3s;
            box-shadow: 0 10px 30px var(--accent-glow);
        }
        .cta-btn:hover {
            transform: translateY(-3px);
            box-shadow: 0 15px 45px rgba(0, 243, 255, 0.4);
        }
        [data-fr] { display: none; }
        body.lang-fr [data-fr] { display: inline; }
        body.lang-fr [data-en] { display: none; }
        .lang-switch { display: flex; gap: 8px; }
        .lang-btn {
            background: none;
            border: 1px solid var(--muted);
            color: var(--muted);
            padding: 6px 12px;
            border-radius: 8px;
            cursor: pointer;
            font-weight: 600;
            transition: 0.2s;
        }
        .lang-btn.active {
            background: white;
            color: black;
            border-color: white;
        }
        @keyframes pulse {
            0% { transform: scale(1); opacity: 0.8; }
            50% { transform: scale(1.05); opacity: 1; }
            100% { transform: scale(1); opacity: 0.8; }
        }
    </style>
    <!-- Structured Data Schema.org JSON-LD — SoftwareApplication + FAQPage -->
    <script type="application/ld+json">
    [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": "${escJson(safeTitle)}",
        "operatingSystem": "Web",
        "applicationCategory": "DesignApplication",
        "offers": [
          {
            "@type": "Offer",
            "name": "Free Tier (3D Design + 1 Verified STL Test)",
            "price": "0.00",
            "priceCurrency": "USD",
            "availability": "https://schema.org/InStock"
          },
          {
            "@type": "Offer",
            "name": "Studios-Pro Unlimited Monthly",
            "price": "10.00",
            "priceCurrency": "USD",
            "availability": "https://schema.org/InStock"
          }
        ],
        "description": "${escJson(safeDesc)}",
        "url": "${urlEn}",
        "screenshot": "${ogImg}",
        "featureList": "${escJson(page.featureEn)}",
        "provider": {
          "@type": "Organization",
          "name": "Studios-Pro",
          "url": "https://studios-pro.com"
        }
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
          {
            "@type": "Question",
            "name": "Is ${escJson(page.h1En)} free to use online?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Yes. Studios-Pro is free to explore, design in 3D, and preview in WebAR in your browser with 1 verified STL test export included. An optional $10/month Pro subscription unlocks unlimited production exports (including Bambu AMS .3MF) and a full commercial license."
            }
          },
          {
            "@type": "Question",
            "name": "Are my design files uploaded to a remote server?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "No. All 3D rendering, mesh parsing, and CAD vector algorithms run locally on your device via client-side WebAssembly and WebGL, guaranteeing complete file privacy."
            }
          },
          {
            "@type": "Question",
            "name": "What export features are supported for ${escJson(page.h1En)}?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "${escJson(page.featureEn)} Supported formats: ${escJson(prof.formats)}."
            }
          }${extraFaqJson}
        ]
      }
    ]
    </script>
</head>
<body>
    <nav class="nav">
        <a href="/" class="logo">
            <img src="/logo_icon_64.png" width="30" height="30" alt="Studios-Pro Logo">
            Studios-Pro
        </a>
        <div class="lang-switch">
            <a href="/${pagePath}" hreflang="en" class="lang-btn active" style="text-decoration:none;">EN</a>
            <a href="${frNavHref}" hreflang="fr" class="lang-btn" style="text-decoration:none;">FR</a>
        </div>
    </nav>

    <div class="container">
        <div class="hero">
            <h1>${page.h1En}</h1>
            <p class="subtitle">${page.descEn}</p>
            <a href="/?ref=${page.ref}" class="cta-btn" style="display:inline-block;background:linear-gradient(135deg,#00f3ff,#3b82f6,#a855f7);color:#000;padding:16px 48px;border-radius:50px;font-size:1.25rem;font-weight:800;text-decoration:none;text-transform:uppercase;letter-spacing:1.5px;transition:0.3s;box-shadow:0 10px 30px rgba(59,130,246,0.4);margin-top:20px;">
                🚀 Open Free Tool — Design 3D & AR Free
            </a>
        </div>

        <section style="margin:60px 0;padding:40px;background:var(--surface);border-radius:24px;border:1px solid rgba(59,130,246,0.15);">
            <h2 style="font-size:2rem;font-weight:800;margin-top:0;color:white;">Recommended Workflow — 3 Steps</h2>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:24px;margin-top:30px;">
                <div style="padding:24px;background:rgba(59,130,246,0.08);border-radius:16px;border:1px solid rgba(59,130,246,0.2);">
                    <div style="font-size:2rem;margin-bottom:12px;">1️⃣</div>
                    <h3 style="color:white;margin:0 0 10px 0;font-size:1.15rem;">${prof.stepsEn[0][0]}</h3>
                    <p style="color:var(--muted);margin:0;font-size:0.95rem;">${prof.stepsEn[0][1]}</p>
                </div>
                <div style="padding:24px;background:rgba(168,85,247,0.08);border-radius:16px;border:1px solid rgba(168,85,247,0.2);">
                    <div style="font-size:2rem;margin-bottom:12px;">2️⃣</div>
                    <h3 style="color:white;margin:0 0 10px 0;font-size:1.15rem;">${prof.stepsEn[1][0]}</h3>
                    <p style="color:var(--muted);margin:0;font-size:0.95rem;">${prof.stepsEn[1][1]}</p>
                </div>
                <div style="padding:24px;background:rgba(0,243,255,0.06);border-radius:16px;border:1px solid rgba(0,243,255,0.15);">
                    <div style="font-size:2rem;margin-bottom:12px;">3️⃣</div>
                    <h3 style="color:white;margin:0 0 10px 0;font-size:1.15rem;">${prof.stepsEn[2][0]}</h3>
                    <p style="color:var(--muted);margin:0;font-size:0.95rem;">${prof.stepsEn[2][1]}</p>
                </div>
            </div>
            <div style="margin-top:24px;padding:18px 20px;border-radius:14px;background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.25);color:#cbd5e1;font-size:0.95rem;">
                <strong style="color:#10b981;">💡 Pro Fabrication Tip:</strong> ${prof.presetTipEn}
            </div>
        </section>

        <div class="features-grid">
            <div class="feature-card">
                <h3>Feature Highlights</h3>
                <p>${page.featureEn}</p>
            </div>
            <div class="feature-card">
                <h3>Secure &amp; Private</h3>
                <p>Files execute locally via GPU WebGL &amp; WebAssembly in Chrome, Safari, Edge, or Firefox — zero server uploads.</p>
            </div>
            <div class="feature-card">
                <h3>Related Studio &amp; Guides</h3>
                <p><a href="/apps/${prof.appSlug}/" style="color:#38bdf8;font-weight:700;text-decoration:none;">Direct Studio Workspace →</a>${prof.guideEn ? `<br><a href="${prof.guideEn}" style="color:#cbd5e1;text-decoration:none;">Step-by-Step Tutorial →</a>` : ''}${prof.compareEn ? `<br><a href="${prof.compareEn}" style="color:#cbd5e1;text-decoration:none;">Software Comparison →</a>` : ''}</p>
            </div>
        </div>

        <div class="faq-section" style="margin-top: 60px; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 40px;">
            <h2 style="font-size: 2.2rem; margin-bottom: 30px; font-weight: 800; background: linear-gradient(135deg, #00f3ff, #3b82f6); -webkit-background-clip: text; -webkit-text-fill-color: transparent; text-align: center;">Frequently Asked Questions</h2>
            <div class="faq-card" style="background: var(--surface); border: 1px solid rgba(255,255,255,0.06); border-radius: 16px; padding: 24px; margin-bottom: 16px;">
                <h3 style="margin: 0 0 10px 0; font-size: 1.15rem; color: white;">Is ${page.h1En} free to use online?</h3>
                <p style="margin: 0; color: var(--muted); font-size: 0.95rem;">Yes. You can design for free with 5 complimentary exports included across all 28+ studios, or upgrade to Studios-Pro Unlimited ($10/month) for unlimited exports and commercial usage rights.</p>
            </div>
            <div class="faq-card" style="background: var(--surface); border: 1px solid rgba(255,255,255,0.06); border-radius: 16px; padding: 24px; margin-bottom: 16px;">
                <h3 style="margin: 0 0 10px 0; font-size: 1.15rem; color: white;">Are my design files uploaded to a remote server?</h3>
                <p style="margin: 0; color: var(--muted); font-size: 0.95rem;">No. All 3D rendering, mesh parsing, and CAD vector algorithms run locally on your device via client-side WebAssembly and WebGL, guaranteeing complete file privacy.</p>
            </div>
            <div class="faq-card" style="background: var(--surface); border: 1px solid rgba(255,255,255,0.06); border-radius: 16px; padding: 24px;">
                <h3 style="margin: 0 0 10px 0; font-size: 1.15rem; color: white;">What export features and printers are supported?</h3>
                <p style="margin: 0; color: var(--muted); font-size: 0.95rem;">${page.featureEn} Formats: ${prof.formats}. Hardware: ${prof.machines}.</p>
            </div>${extraFaqHtml}
        </div>

        <div class="cta-container">
            <a href="/?ref=${page.ref}" class="cta-btn">Open Free App</a>
        </div>

        <section style="margin-top: 55px; background: var(--surface); border: 1px solid rgba(255,255,255,0.08); border-radius: 20px; padding: 32px; overflow-x: auto;">
            <h2 style="font-size: 1.65rem; font-weight: 800; margin-top: 0; margin-bottom: 18px; color: #38bdf8;">Technical Specifications &amp; Hardware Compatibility</h2>
            <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.95rem;">
                <tbody>
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
                        <th style="padding: 12px 14px; color: var(--muted); width: 35%;">Tool / Module</th>
                        <td style="padding: 12px 14px; color: #fff; font-weight: 600;">${page.h1En}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
                        <th style="padding: 12px 14px; color: var(--muted);">Core Capabilities</th>
                        <td style="padding: 12px 14px; color: #e2e8f0;">${page.featureEn}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
                        <th style="padding: 12px 14px; color: var(--muted);">Supported Formats</th>
                        <td style="padding: 12px 14px; color: #38bdf8; font-weight: 600;">${prof.formats}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
                        <th style="padding: 12px 14px; color: var(--muted);">Target Machines</th>
                        <td style="padding: 12px 14px; color: #e2e8f0;">${prof.machines}</td>
                    </tr>
                    <tr>
                        <th style="padding: 12px 14px; color: var(--muted);">Execution &amp; Privacy</th>
                        <td style="padding: 12px 14px; color: #10b981; font-weight: 600;">100% Local In-Browser WebGL2 / WebAssembly (Desktop &amp; Mobile — No Cloud Upload)</td>
                    </tr>
                </tbody>
            </table>
        </section>

        <!-- Internal SEO Cross-Linking Directory -->
        <nav aria-label="Studios-Pro Complete Tool Directory" style="margin-top: 50px; padding: 32px; background: rgba(15, 23, 42, 0.45); border: 1px solid rgba(255,255,255,0.07); border-radius: 20px;">
            <h2 style="font-size: 1.4rem; font-weight: 800; color: #fff; margin-top: 0; margin-bottom: 16px;">Explore All 3D, 4D, Multi-Color 3MF &amp; CNC Studios</h2>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 18px; font-size: 0.9rem;">
                <div>
                    <strong style="color: #38bdf8; display: block; margin-bottom: 8px;">🔥 Flagship 3D &amp; 4D Studios</strong>
                    <ul style="list-style: none; padding: 0; margin: 0; line-height: 2;">
                        <li><a href="/tools/filament-td-database" style="color: #38bdf8; font-weight:600; text-decoration: none;">📊 266 Filament TD Database (Free)</a></li>
                        <li><a href="/tools/photo-to-3d-4d-relief-glb-stl" style="color: var(--muted); text-decoration: none;">Photo to 3D/4D Relief &amp; GLB</a></li>
                        <li><a href="/tools/multicolor-3mf-painter" style="color: var(--muted); text-decoration: none;">Multi-Color 3MF Painter (AMS)</a></li>
                        <li><a href="/tools/3d-qr-wifi-coaster-generator" style="color: var(--muted); text-decoration: none;">3D QR Wi-Fi Coaster Maker</a></li>
                        <li><a href="/tools/filament-painting-studio-online" style="color: var(--muted); text-decoration: none;">Filament Layer-Swap Painting</a></li>
                        <li><a href="/tools/3d-portrait-bas-relief-coin-medal-maker" style="color: var(--muted); text-decoration: none;">3D Portrait Coin &amp; Medal STL</a></li>
                    </ul>
                </div>
                <div>
                    <strong style="color: #a855f7; display: block; margin-bottom: 8px;">🛠️ Makers &amp; Generators</strong>
                    <ul style="list-style: none; padding: 0; margin: 0; line-height: 2;">
                        <li><a href="/tools/lithophane-maker-online" style="color: var(--muted); text-decoration: none;">3D Lithophane Maker Online</a></li>
                        <li><a href="/tools/image-to-cnc-relief" style="color: var(--muted); text-decoration: none;">Image to CNC Wood Relief STL</a></li>
                        <li><a href="/tools/cryptex-puzzle-box-stl-generator" style="color: var(--muted); text-decoration: none;">Cryptex Puzzle Box STL Maker</a></li>
                        <li><a href="/tools/3d-watch-mechanism-generator" style="color: var(--muted); text-decoration: none;">3D Watch Mechanism Generator</a></li>
                        <li><a href="/tools/flexi-articulated-3d-generator" style="color: var(--muted); text-decoration: none;">Flexi Articulated 3D Generator</a></li>
                        <li><a href="/tools/laser-cut-box-generator" style="color: var(--muted); text-decoration: none;">Laser Cut Finger-Joint Box DXF</a></li>
                    </ul>
                </div>
                <div>
                    <strong style="color: #00f3ff; display: block; margin-bottom: 8px;">🔄 Viewers &amp; Converters</strong>
                    <ul style="list-style: none; padding: 0; margin: 0; line-height: 2;">
                        <li><a href="/viewer/stl" style="color: var(--muted); text-decoration: none;">Free Online STL Viewer</a></li>
                        <li><a href="/viewer/3mf" style="color: var(--muted); text-decoration: none;">Online 3MF Print Inspector</a></li>
                        <li><a href="/viewer/glb" style="color: var(--muted); text-decoration: none;">GLB / GLTF 3D Model Viewer</a></li>
                        <li><a href="/viewer/dxf" style="color: var(--muted); text-decoration: none;">AutoCAD DXF Viewer Online</a></li>
                        <li><a href="/convert/photo-to-3d-relief-stl" style="color: var(--muted); text-decoration: none;">Photo to 3D Relief STL</a></li>
                        <li><a href="/convert/photo-to-filament-painting-3mf" style="color: var(--muted); text-decoration: none;">Photo to Filament Painting 3MF</a></li>
                    </ul>
                </div>
                <div>
                    <strong style="color: #10b981; display: block; margin-bottom: 8px;">⚖️ Free Software Alternatives</strong>
                    <ul style="list-style: none; padding: 0; margin: 0; line-height: 2;">
                        <li><a href="/compare/free-alternative-to-hueforge" style="color: var(--muted); text-decoration: none;">Free HueForge Alternative</a></li>
                        <li><a href="/compare/free-alternative-to-bambu-studio-color-painting" style="color: var(--muted); text-decoration: none;">Bambu 3MF Painter Alternative</a></li>
                        <li><a href="/compare/free-photo-to-3d-relief-sculptok-itslitho-alternative" style="color: var(--muted); text-decoration: none;">SculptOK &amp; ItsLitho Alternative</a></li>
                        <li><a href="/compare/free-alternative-to-meshmixer" style="color: var(--muted); text-decoration: none;">Free Meshmixer Alternative</a></li>
                        <li><a href="/compare/vectric-aspire-free-alternative-browser" style="color: var(--muted); text-decoration: none;">Vectric Aspire CNC Alternative</a></li>
                        <li><a href="/blog/" style="color: var(--muted); text-decoration: none;">📚 3D &amp; CNC Guides &amp; Tutorials</a></li>
                    </ul>
                </div>
            </div>
        </nav>
    </div>
</body>
</html>`;
};

const compareTemplate = (comp) => {
  const pagePath = `compare/${comp.id}`;
  const urlEn = `https://studios-pro.com/${pagePath}`;
  const urlFr = `https://studios-pro.com/fr/${pagePath}`;
  const prof = getDomainProfile(comp.ref);
  const ogImg = comp.ogImage || prof.ogImage || 'https://studios-pro.com/og_banner.jpg';
  const safeTitle = trimSeo(comp.titleEn, 65);
  const safeDesc = trimSeo(comp.descEn, 158);
  
  const tableRows = comp.table.map(row => `
    <tr>
      <td style="padding: 16px; border-bottom: 1px solid rgba(255,255,255,0.06); font-weight: 600;">${row.featureEn}</td>
      <td style="padding: 16px; border-bottom: 1px solid rgba(255,255,255,0.06); color: #00f3ff; font-weight: 700;">
        ✓ ${row.us}
      </td>
      <td style="padding: 16px; border-bottom: 1px solid rgba(255,255,255,0.06); color: var(--muted);">
        ${row.competitor}
      </td>
    </tr>
  `).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${safeTitle}</title>
    <meta name="description" content="${escAttr(safeDesc)}">
    <link rel="icon" type="image/png" href="/logo_icon_64.png">
    
    <!-- Open Graph / Facebook -->
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="en_US" />
    <meta property="og:locale:alternate" content="fr_FR" />
    <meta property="og:url" content="${urlEn}" />
    <meta property="og:title" content="${escAttr(safeTitle)}" />
    <meta property="og:description" content="${escAttr(safeDesc)}" />
    <meta property="og:image" content="${ogImg}" />
    
    <!-- Twitter -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${urlEn}" />
    <meta name="twitter:title" content="${escAttr(safeTitle)}" />
    <meta name="twitter:description" content="${escAttr(safeDesc)}" />
    <meta name="twitter:image" content="${ogImg}" />
    
    <!-- Canonical & Hreflang -->
    <link rel="canonical" href="${urlEn}" />
    <link rel="alternate" hreflang="en" href="${urlEn}" />
    <link rel="alternate" hreflang="fr" href="${urlFr}" />
    <link rel="alternate" hreflang="x-default" href="${urlEn}" />

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;800&display=swap" rel="stylesheet">
    <script defer src="/js/sp-analytics.js"></script>
    <style>
        :root {
            --bg: #05070a;
            --surface: rgba(15, 23, 42, 0.6);
            --accent: #3b82f6;
            --accent-glow: rgba(59, 130, 246, 0.4);
            --text: #f8fafc;
            --muted: #94a3b8;
        }
        body {
            background: var(--bg);
            color: var(--text);
            font-family: 'Outfit', sans-serif;
            margin: 0;
            padding: 0;
            line-height: 1.8;
            overflow-x: hidden;
        }
        .nav {
            padding: 20px 40px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 1px solid rgba(255,255,255,0.08);
            background: rgba(5, 7, 10, 0.8);
            backdrop-filter: blur(12px);
            position: sticky;
            top: 0;
            z-index: 100;
        }
        .logo {
            font-weight: 800;
            font-size: 1.5rem;
            color: white;
            text-decoration: none;
            display: flex;
            align-items: center;
            gap: 10px;
        }
        .logo img {
            border-radius: 6px;
        }
        .container {
            max-width: 960px;
            margin: 60px auto;
            padding: 0 24px;
        }
        .hero {
            text-align: center;
            margin-bottom: 50px;
        }
        .badge {
            display: inline-block;
            background: rgba(59, 130, 246, 0.15);
            color: #60a5fa;
            border: 1px solid rgba(59, 130, 246, 0.3);
            border-radius: 999px;
            padding: 6px 18px;
            font-size: 0.9rem;
            font-weight: 600;
            margin-bottom: 20px;
        }
        h1 {
            font-size: 3rem;
            margin-bottom: 20px;
            line-height: 1.25;
            font-weight: 800;
            background: linear-gradient(135deg, #00f3ff, #3b82f6, #a855f7);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            background-clip: text;
        }
        p.subtitle {
            font-size: 1.2rem;
            color: var(--muted);
            max-width: 750px;
            margin: 0 auto 30px auto;
        }
        .comparison-table-wrap {
            background: var(--surface);
            border: 1px solid rgba(255,255,255,0.08);
            border-radius: 20px;
            overflow: hidden;
            box-shadow: 0 20px 50px rgba(0,0,0,0.4);
            margin: 40px 0;
            backdrop-filter: blur(10px);
        }
        table {
            width: 100%;
            border-collapse: collapse;
            text-align: left;
        }
        th {
            background: rgba(15, 23, 42, 0.9);
            padding: 18px 16px;
            font-size: 1.05rem;
            font-weight: 700;
            border-bottom: 1px solid rgba(255,255,255,0.12);
        }
        .features-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
            gap: 24px;
            margin-top: 50px;
        }
        .feature-card {
            background: var(--surface);
            border: 1px solid rgba(255,255,255,0.06);
            border-radius: 16px;
            padding: 24px;
            backdrop-filter: blur(8px);
        }
        .feature-card h3 {
            font-size: 1.25rem;
            margin-top: 0;
            color: white;
            margin-bottom: 10px;
        }
        .feature-card p {
            color: var(--muted);
            font-size: 0.95rem;
            margin: 0;
        }
        .cta-container {
            text-align: center;
            margin: 70px 0 30px 0;
            padding: 48px;
            background: linear-gradient(135deg, rgba(59,130,246,0.1), rgba(168,85,247,0.1));
            border-radius: 24px;
            border: 1px solid rgba(59,130,246,0.2);
            box-shadow: 0 20px 50px rgba(0,0,0,0.4);
        }
        .cta-btn {
            display: inline-block;
            background: linear-gradient(135deg, #00f3ff, #3b82f6, #a855f7);
            color: #000;
            padding: 16px 48px;
            border-radius: 50px;
            font-size: 1.25rem;
            font-weight: 800;
            text-decoration: none;
            text-transform: uppercase;
            letter-spacing: 1.5px;
            transition: 0.3s;
            box-shadow: 0 10px 30px var(--accent-glow);
        }
        .cta-btn:hover {
            transform: translateY(-3px);
            box-shadow: 0 15px 45px rgba(0, 243, 255, 0.4);
        }
        [data-fr] { display: none; }
        body.lang-fr [data-fr] { display: inline; }
        body.lang-fr [data-en] { display: none; }
        .lang-switch { display: flex; gap: 8px; }
        .lang-btn {
            background: none;
            border: 1px solid var(--muted);
            color: var(--muted);
            padding: 6px 12px;
            border-radius: 8px;
            cursor: pointer;
            font-weight: 600;
            transition: 0.2s;
        }
        .lang-btn.active {
            background: white;
            color: black;
            border-color: white;
        }
    </style>
    <!-- Structured Data: SoftwareApplication & FAQPage -->
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "SoftwareApplication",
          "name": "Studios-Pro",
          "url": "https://studios-pro.com/${pagePath}",
          "applicationCategory": "DesignApplication",
          "operatingSystem": "Web Browser",
          "description": "${comp.descEn}",
          "offers": [
            {
              "@type": "Offer",
              "name": "Free Tier (3D Design + 1 Verified STL Test)",
              "price": "0.00",
              "priceCurrency": "USD",
              "availability": "https://schema.org/InStock"
            },
            {
              "@type": "Offer",
              "name": "Studios-Pro Unlimited Monthly",
              "price": "10.00",
              "priceCurrency": "USD",
              "availability": "https://schema.org/InStock"
            }
          ],
          "publisher": {
            "@type": "Organization",
            "name": "Studios-Pro",
            "url": "https://studios-pro.com"
          }
        },
        {
          "@type": "FAQPage",
          "mainEntity": [
            {
              "@type": "Question",
              "name": "Why use Studios-Pro instead of ${escJson(comp.targetSoftware)}?",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "Studios-Pro runs 100% in your web browser with zero software installation, full client-side privacy, cross-platform compatibility across Windows, Mac, iPad, and Chromebook, and instant STL, OBJ, 3MF, DXF, and G-Code exports."
              }
            },
            {
              "@type": "Question",
              "name": "Is Studios-Pro free to use?",
              "acceptedAnswer": {
                "@type": "Answer",
                "text": "Yes. Studios-Pro is free to explore and design across all 28+ studios with 1 verified STL test export included, plus an optional $10/month Pro plan for unlimited exports (including Bambu AMS .3MF) and commercial rights."
              }
            }
          ]
        }
      ]
    }
    </script>
</head>
<body>
    <div class="nav">
        <a href="/" class="logo">
            <img src="/logo_icon_64.png" alt="Studios-Pro Logo" width="32" height="32">
            <span>Studios-Pro</span>
        </a>
        <div class="lang-switch">
            <a href="/${pagePath}" hreflang="en" class="lang-btn active" style="text-decoration:none;">EN</a>
            <a href="/fr/${pagePath}" hreflang="fr" class="lang-btn" style="text-decoration:none;">FR</a>
        </div>
    </div>

    <div class="container">
        <div class="hero">
            <div class="badge">Software Comparison &bull; 2026</div>
            <h1>${comp.h1En}</h1>
            <p class="subtitle">${comp.leadEn}</p>
        </div>

        <div class="comparison-table-wrap">
            <table>
                <thead>
                    <tr>
                        <th>Feature / Capability</th>
                        <th style="color: #00f3ff;">Studios-Pro (Web)</th>
                        <th style="color: var(--muted);">${comp.targetSoftware}</th>
                    </tr>
                </thead>
                <tbody>
                    ${tableRows}
                </tbody>
            </table>
        </div>

        <div class="features-grid">
            <div class="feature-card">
                <h3>⚡ Zero Software Downloads</h3>
                <p>Launch instantly inside Google Chrome, Safari, Edge, or Firefox. Works flawlessly on Mac, Windows, Linux, iPad, and Chromebook.</p>
            </div>
            <div class="feature-card">
                <h3>🔒 100% Client-Side Privacy</h3>
                <p>Your 3D meshes, CAD vectors, and private drawings never touch a third-party server. All compute runs on your device GPU.</p>
            </div>
            <div class="feature-card">
                <h3>🚀 Rapid Multi-Format Export</h3>
                <p>Generate production-ready STL for 3D printing, multi-color 3MF for Bambu AMS, CAD DXF vectors, SVG artwork, and CNC G-Code in one place.</p>
            </div>
            <div class="feature-card">
                <h3>🌐 Complete 3D &amp; CAD Suite</h3>
                <p>Access interactive WebAR previewing, precision relief carving, and direct browser CAD tools all in one unified hub.</p>
            </div>
        </div>

        <div class="faq-section" style="margin-top: 52px; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 36px;">
            <h2 style="font-size: 2rem; margin-bottom: 24px; font-weight: 800; background: linear-gradient(135deg, #00f3ff, #3b82f6); -webkit-background-clip: text; -webkit-text-fill-color: transparent; text-align: center;">Frequently Asked Questions</h2>
            <div class="faq-card" style="background: var(--surface); border: 1px solid rgba(255,255,255,0.06); border-radius: 16px; padding: 24px; margin-bottom: 16px;">
                <h3 style="margin: 0 0 10px 0; font-size: 1.15rem; color: white;">Why use Studios-Pro instead of ${comp.targetSoftware}?</h3>
                <p style="margin: 0; color: var(--muted); font-size: 0.95rem;">Studios-Pro runs 100% in your web browser with zero software installation, full client-side privacy, cross-platform compatibility across Windows, Mac, iPad, and Chromebook, and instant STL, OBJ, 3MF, DXF, and G-Code exports.</p>
            </div>
            <div class="faq-card" style="background: var(--surface); border: 1px solid rgba(255,255,255,0.06); border-radius: 16px; padding: 24px;">
                <h3 style="margin: 0 0 10px 0; font-size: 1.15rem; color: white;">Is Studios-Pro free to use?</h3>
                <p style="margin: 0; color: var(--muted); font-size: 0.95rem;">Yes, Studios-Pro offers free in-browser 3D design across all 28+ creative studios with 1 verified STL test export included, plus an optional $10/month Pro plan for unlimited production exports and commercial rights.</p>
            </div>
        </div>

        <div class="cta-container">
            <h2 style="color: white; margin-top: 0; font-size: 2rem;">Ready to create with Studios-Pro?</h2>
            <p style="color: var(--muted); margin-bottom: 30px;">Free 3D design &amp; WebAR preview + 1 verified STL test export — no credit card required. Unlimited Pro at $10/month.</p>
            <a href="/?ref=${comp.ref}" class="cta-btn">Launch Free Tool</a>
        </div>

        <section style="margin-top: 55px; background: var(--surface); border: 1px solid rgba(255,255,255,0.08); border-radius: 20px; padding: 32px; overflow-x: auto;">
            <h2 style="font-size: 1.65rem; font-weight: 800; margin-top: 0; margin-bottom: 18px; color: #38bdf8;">Technical Specifications &amp; Hardware Compatibility</h2>
            <table style="width: 100%; border-collapse: collapse; text-align: left; font-size: 0.95rem;">
                <tbody>
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
                        <th style="padding: 12px 14px; color: var(--muted); width: 35%;">Tool / Module</th>
                        <td style="padding: 12px 14px; color: #fff; font-weight: 600;">${comp.h1En}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
                        <th style="padding: 12px 14px; color: var(--muted);">Core Capabilities</th>
                        <td style="padding: 12px 14px; color: #e2e8f0;">${comp.leadEn}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
                        <th style="padding: 12px 14px; color: var(--muted);">Supported Formats</th>
                        <td style="padding: 12px 14px; color: #38bdf8; font-weight: 600;">STL, OBJ, 3MF (Bambu AMS / OrcaSlicer), GLB / GLTF 2.0, DXF, SVG, G-Code, PNG/JPG</td>
                    </tr>
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
                        <th style="padding: 12px 14px; color: var(--muted);">Target Machines</th>
                        <td style="padding: 12px 14px; color: #e2e8f0;">Bambu Lab (X1C, P1S, A1 AMS), Prusa, Creality, Anycubic, Elegoo Resin, GRBL CNC &amp; Diode/CO2 Laser</td>
                    </tr>
                    <tr>
                        <th style="padding: 12px 14px; color: var(--muted);">Execution &amp; Privacy</th>
                        <td style="padding: 12px 14px; color: #10b981; font-weight: 600;">100% Local In-Browser WebGL2 / WebAssembly (Desktop &amp; Mobile — No Cloud Upload)</td>
                    </tr>
                </tbody>
            </table>
        </section>

        <!-- Internal SEO Cross-Linking Directory -->
        <nav aria-label="Studios-Pro Complete Tool Directory" style="margin-top: 50px; padding: 32px; background: rgba(15, 23, 42, 0.45); border: 1px solid rgba(255,255,255,0.07); border-radius: 20px;">
            <h2 style="font-size: 1.4rem; font-weight: 800; color: #fff; margin-top: 0; margin-bottom: 16px;">Explore All 3D, 4D, Multi-Color 3MF &amp; CNC Studios</h2>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 18px; font-size: 0.9rem;">
                <div>
                    <strong style="color: #38bdf8; display: block; margin-bottom: 8px;">🔥 Flagship 3D &amp; 4D Studios</strong>
                    <ul style="list-style: none; padding: 0; margin: 0; line-height: 2;">
                        <li><a href="/tools/filament-td-database" style="color: #38bdf8; font-weight:600; text-decoration: none;">📊 266 Filament TD Database (Free)</a></li>
                        <li><a href="/tools/photo-to-3d-4d-relief-glb-stl" style="color: var(--muted); text-decoration: none;">Photo to 3D/4D Relief &amp; GLB</a></li>
                        <li><a href="/tools/multicolor-3mf-painter" style="color: var(--muted); text-decoration: none;">Multi-Color 3MF Painter (AMS)</a></li>
                        <li><a href="/tools/3d-qr-wifi-coaster-generator" style="color: var(--muted); text-decoration: none;">3D QR Wi-Fi Coaster Maker</a></li>
                        <li><a href="/tools/filament-painting-studio-online" style="color: var(--muted); text-decoration: none;">Filament Layer-Swap Painting</a></li>
                        <li><a href="/tools/3d-portrait-bas-relief-coin-medal-maker" style="color: var(--muted); text-decoration: none;">3D Portrait Coin &amp; Medal STL</a></li>
                    </ul>
                </div>
                <div>
                    <strong style="color: #a855f7; display: block; margin-bottom: 8px;">🛠️ Makers &amp; Generators</strong>
                    <ul style="list-style: none; padding: 0; margin: 0; line-height: 2;">
                        <li><a href="/tools/lithophane-maker-online" style="color: var(--muted); text-decoration: none;">3D Lithophane Maker Online</a></li>
                        <li><a href="/tools/image-to-cnc-relief" style="color: var(--muted); text-decoration: none;">Image to CNC Wood Relief STL</a></li>
                        <li><a href="/tools/cryptex-puzzle-box-stl-generator" style="color: var(--muted); text-decoration: none;">Cryptex Puzzle Box STL Maker</a></li>
                        <li><a href="/tools/3d-watch-mechanism-generator" style="color: var(--muted); text-decoration: none;">3D Watch Mechanism Generator</a></li>
                        <li><a href="/tools/flexi-articulated-3d-generator" style="color: var(--muted); text-decoration: none;">Flexi Articulated 3D Generator</a></li>
                        <li><a href="/tools/laser-cut-box-generator" style="color: var(--muted); text-decoration: none;">Laser Cut Finger-Joint Box DXF</a></li>
                    </ul>
                </div>
                <div>
                    <strong style="color: #00f3ff; display: block; margin-bottom: 8px;">🔄 Viewers &amp; Converters</strong>
                    <ul style="list-style: none; padding: 0; margin: 0; line-height: 2;">
                        <li><a href="/viewer/stl" style="color: var(--muted); text-decoration: none;">Free Online STL Viewer</a></li>
                        <li><a href="/viewer/3mf" style="color: var(--muted); text-decoration: none;">Online 3MF Print Inspector</a></li>
                        <li><a href="/viewer/glb" style="color: var(--muted); text-decoration: none;">GLB / GLTF 3D Model Viewer</a></li>
                        <li><a href="/viewer/dxf" style="color: var(--muted); text-decoration: none;">AutoCAD DXF Viewer Online</a></li>
                        <li><a href="/convert/photo-to-3d-relief-stl" style="color: var(--muted); text-decoration: none;">Photo to 3D Relief STL</a></li>
                        <li><a href="/convert/photo-to-filament-painting-3mf" style="color: var(--muted); text-decoration: none;">Photo to Filament Painting 3MF</a></li>
                    </ul>
                </div>
                <div>
                    <strong style="color: #10b981; display: block; margin-bottom: 8px;">⚖️ Free Software Alternatives</strong>
                    <ul style="list-style: none; padding: 0; margin: 0; line-height: 2;">
                        <li><a href="/compare/free-alternative-to-hueforge" style="color: var(--muted); text-decoration: none;">Free HueForge Alternative</a></li>
                        <li><a href="/compare/free-alternative-to-bambu-studio-color-painting" style="color: var(--muted); text-decoration: none;">Bambu 3MF Painter Alternative</a></li>
                        <li><a href="/compare/free-photo-to-3d-relief-sculptok-itslitho-alternative" style="color: var(--muted); text-decoration: none;">SculptOK &amp; ItsLitho Alternative</a></li>
                        <li><a href="/compare/free-alternative-to-meshmixer" style="color: var(--muted); text-decoration: none;">Free Meshmixer Alternative</a></li>
                        <li><a href="/compare/vectric-aspire-free-alternative-browser" style="color: var(--muted); text-decoration: none;">Vectric Aspire CNC Alternative</a></li>
                        <li><a href="/blog/" style="color: var(--muted); text-decoration: none;">📚 3D &amp; CNC Guides &amp; Tutorials</a></li>
                    </ul>
                </div>
            </div>
        </nav>
    </div>
</body>
</html>`;
};

// Native French SEO templates (/fr/, /fr/tools/*, /fr/compare/*)
const templateFrTool = (page) => {
  const pagePath = `tools/${page.id}`;
  const urlEn = `https://studios-pro.com/${pagePath}`;
  const urlFr = `https://studios-pro.com/fr/${pagePath}`;
  const prof = getDomainProfile(page.ref);
  const ogImg = page.ogImage || prof.ogImage || 'https://studios-pro.com/og_banner.jpg';
  const safeTitle = trimSeo(page.titleFr, 65);
  const safeDesc = trimSeo(page.descFr, 158);
  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const extraFaqJson = prof.faqExtraFr ? `,\n          {
            "@type": "Question",
            "name": "${esc(prof.faqExtraFr.q)}",
            "acceptedAnswer": { "@type": "Answer", "text": "${esc(prof.faqExtraFr.a)}" }
          }` : '';
  const extraFaqHtml = prof.faqExtraFr ? `<div class="faq-card" style="border-color:rgba(56,189,248,0.22);"><h3 style="color:#38bdf8;">${prof.faqExtraFr.q}</h3><p>${prof.faqExtraFr.a}</p></div>` : '';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${safeTitle}</title>
    <meta name="description" content="${escAttr(safeDesc)}">
    <link rel="icon" type="image/png" href="/logo_icon_64.png">
    <link rel="canonical" href="${urlFr}" />
    <link rel="alternate" hreflang="fr" href="${urlFr}" />
    <link rel="alternate" hreflang="en" href="${urlEn}" />
    <link rel="alternate" hreflang="x-default" href="${urlEn}" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="fr_FR" />
    <meta property="og:locale:alternate" content="en_US" />
    <meta property="og:url" content="${urlFr}" />
    <meta property="og:title" content="${escAttr(safeTitle)}" />
    <meta property="og:description" content="${escAttr(safeDesc)}" />
    <meta property="og:image" content="${ogImg}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escAttr(safeTitle)}" />
    <meta name="twitter:description" content="${escAttr(safeDesc)}" />
    <meta name="twitter:image" content="${ogImg}" />
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;800&display=swap" rel="stylesheet">
    <script defer src="/js/sp-analytics.js"></script>
    <style>
        :root { --bg: #05070a; --surface: rgba(15, 23, 42, 0.72); --accent: #3b82f6; --text: #f8fafc; --muted: #94a3b8; }
        * { box-sizing: border-box; }
        body { background: var(--bg); color: var(--text); font-family: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif; margin: 0; line-height: 1.75; }
        .nav { padding: 16px 32px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.08); background: rgba(5,7,10,0.88); backdrop-filter: blur(12px); position: sticky; top: 0; z-index: 100; }
        .logo { font-weight: 800; font-size: 1.4rem; color: white; text-decoration: none; display: flex; align-items: center; gap: 10px; }
        .lang-switch { display: flex; gap: 8px; }
        .lang-btn { border: 1px solid rgba(255,255,255,0.25); color: var(--muted); padding: 5px 11px; border-radius: 6px; text-decoration: none; font-weight: 700; font-size: 0.85rem; }
        .lang-btn.active { background: #fff; color: #020617; border-color: #fff; }
        .container { max-width: 900px; margin: 50px auto 70px; padding: 0 20px; }
        .hero { text-align: center; margin-bottom: 44px; }
        h1 { font-size: 2.8rem; margin: 0 0 18px; line-height: 1.2; background: linear-gradient(135deg, #00f3ff, #3b82f6, #a855f7); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .subtitle { color: var(--muted); font-size: 1.15rem; max-width: 720px; margin: 0 auto 28px; }
        .cta-btn { display: inline-block; background: linear-gradient(135deg, #00f3ff, #3b82f6, #a855f7); color: #020617; padding: 15px 40px; border-radius: 999px; font-size: 1.1rem; font-weight: 800; text-decoration: none; text-transform: uppercase; letter-spacing: 1px; box-shadow: 0 10px 30px rgba(59,130,246,0.35); }
        .card-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 20px; margin: 40px 0; }
        .card { background: var(--surface); border: 1px solid rgba(255,255,255,0.08); border-radius: 16px; padding: 22px; }
        .card h3 { margin: 0 0 10px; color: #fff; font-size: 1.15rem; }
        .card p { margin: 0; color: var(--muted); font-size: 0.96rem; }
        .faq-card { background: var(--surface); border: 1px solid rgba(255,255,255,0.08); border-radius: 14px; padding: 20px; margin-bottom: 14px; }
        .faq-card h3 { margin: 0 0 8px; color: #fff; font-size: 1.1rem; }
        .faq-card p { margin: 0; color: var(--muted); font-size: 0.96rem; }
        .footer-nav { margin-top: 46px; padding-top: 22px; border-top: 1px solid rgba(255,255,255,0.08); display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
        .footer-nav a { color: #38bdf8; text-decoration: none; padding: 7px 14px; border-radius: 8px; background: rgba(56,189,248,0.08); font-size: 0.92rem; }
        @media (max-width: 640px) { .nav { padding: 14px 16px; } h1 { font-size: 1.95rem; } }
    </style>
    <script type="application/ld+json">
    [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": "${esc(page.titleFr)}",
        "inLanguage": "fr",
        "operatingSystem": "Web",
        "applicationCategory": "DesignApplication",
        "offers": { "@type": "Offer", "price": "0.00", "priceCurrency": "USD" },
        "description": "${esc(page.descFr)}",
        "url": "${urlFr}",
        "screenshot": "${ogImg}",
        "featureList": "${esc(page.featureFr)}"
      },
      {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "inLanguage": "fr",
        "mainEntity": [
          {
            "@type": "Question",
            "name": "Cet outil est-il gratuit en ligne ?",
            "acceptedAnswer": { "@type": "Answer", "text": "Oui, Studios-Pro permet de créer en 3D et prévisualiser en WebAR gratuitement dans votre navigateur, avec 1 export d'essai STL vérifié inclus." }
          },
          {
            "@type": "Question",
            "name": "Mes fichiers sont-ils envoyés sur un serveur ?",
            "acceptedAnswer": { "@type": "Answer", "text": "Non. Tout le rendu 3D et les conversions CAO s'exécutent à 100 % localement sur votre appareil via WebGL et WebAssembly." }
          },
          {
            "@type": "Question",
            "name": "Quelles fonctionnalités d'export et machines sont compatibles ?",
            "acceptedAnswer": { "@type": "Answer", "text": "${esc(page.featureFr)} Formats : ${esc(prof.formats)}. Machines : ${esc(prof.machines)}." }
          }${extraFaqJson}
        ]
      }
    ]
    </script>
</head>
<body>
    <nav class="nav">
        <a href="/fr/" class="logo"><img src="/logo_icon_64.png" width="30" height="30" style="border-radius:6px;" alt="Logo Studios-Pro">Studios-Pro</a>
        <div class="lang-switch">
            <a href="/${pagePath}" hreflang="en" class="lang-btn">EN</a>
            <a href="/fr/${pagePath}" hreflang="fr" class="lang-btn active">FR</a>
        </div>
    </nav>
    <main class="container">
        <div class="hero">
            <h1>${page.h1Fr}</h1>
            <p class="subtitle">${page.descFr}</p>
            <a href="/?ref=${page.ref}" class="cta-btn" onclick="try{localStorage.setItem('sp_lang','fr');}catch(_){}">Ouvrir l'Outil Gratuit — Sans Inscription</a>
        </div>
        <div class="card-grid">
            <div class="card"><h3>1. ${prof.stepsFr[0][0]}</h3><p>${prof.stepsFr[0][1]}</p></div>
            <div class="card"><h3>2. ${prof.stepsFr[1][0]}</h3><p>${prof.stepsFr[1][1]}</p></div>
            <div class="card"><h3>3. ${prof.stepsFr[2][0]}</h3><p>${prof.stepsFr[2][1]}</p></div>
        </div>
        <div class="card" style="border-color:rgba(16,185,129,0.28);margin-bottom:32px;">
            <h3 style="color:#10b981;">💡 Réglages Pro &amp; Formats Compatibles</h3>
            <p>${prof.presetTipFr}<br><strong style="color:#38bdf8;">Formats :</strong> ${prof.formats} &bull; <strong style="color:#e2e8f0;">Machines :</strong> ${prof.machines}</p>
        </div>
        <section style="margin-top:40px;">
            <h2 style="text-align:center;color:#38bdf8;">Questions Fréquentes</h2>
            <div class="faq-card"><h3>${page.h1Fr} est-il gratuit en ligne ?</h3><p>Oui, Studios-Pro permet de créer en 3D dans votre navigateur sans téléchargement, avec 1 export d'essai STL vérifié inclus (et Pro à 10 $/mois pour les exports illimités &amp; .3MF Bambu AMS).</p></div>
            <div class="faq-card"><h3>Mes fichiers sont-ils envoyés sur un serveur ?</h3><p>Non. Tout le rendu 3D et les conversions CAO s'exécutent à 100 % localement sur votre appareil via WebGL et WebAssembly.</p></div>
            <div class="faq-card"><h3>Quelles fonctionnalités d'export sont incluses ?</h3><p>${page.featureFr}</p></div>
            ${extraFaqHtml}
        </section>
        <nav class="footer-nav" aria-label="Navigation Française">
            <a href="/fr/">Accueil Français</a>
            <a href="/apps/${prof.appSlug}/">Studio Direct</a>
            ${prof.guideFr ? `<a href="${prof.guideFr}">Tutoriel Détaillé</a>` : ''}
            ${prof.compareFr ? `<a href="${prof.compareFr}">Comparatif</a>` : ''}
            <a href="/fr/showcase/">Galerie 3D</a>
            <a href="/fr/blog/">Tutoriels FR</a>
            <a href="/fr/faq">FAQ FR</a>
            <a href="/${pagePath}" hreflang="en">English Version</a>
        </nav>
    </main>
</body>
</html>`;
};

const templateFrCompare = (comp) => {
  const pagePath = `compare/${comp.id}`;
  const urlEn = `https://studios-pro.com/${pagePath}`;
  const urlFr = `https://studios-pro.com/fr/${pagePath}`;
  const prof = getDomainProfile(comp.ref);
  const ogImg = comp.ogImage || prof.ogImage || 'https://studios-pro.com/og_banner.jpg';
  const safeTitle = trimSeo(comp.titleFr, 65);
  const safeDesc = trimSeo(comp.descFr, 158);
  const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const rows = comp.table.map(r => `<tr><td style="padding:14px;border-bottom:1px solid rgba(255,255,255,0.06);font-weight:600;">${r.featureFr}</td><td style="padding:14px;border-bottom:1px solid rgba(255,255,255,0.06);color:#00f3ff;font-weight:700;">✓ ${r.us}</td><td style="padding:14px;border-bottom:1px solid rgba(255,255,255,0.06);color:#94a3b8;">${r.competitor}</td></tr>`).join('');

  return `<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${safeTitle}</title>
    <meta name="description" content="${escAttr(safeDesc)}">
    <link rel="icon" type="image/png" href="/logo_icon_64.png">
    <link rel="canonical" href="${urlFr}" />
    <link rel="alternate" hreflang="fr" href="${urlFr}" />
    <link rel="alternate" hreflang="en" href="${urlEn}" />
    <link rel="alternate" hreflang="x-default" href="${urlEn}" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="fr_FR" />
    <meta property="og:locale:alternate" content="en_US" />
    <meta property="og:url" content="${urlFr}" />
    <meta property="og:title" content="${escAttr(safeTitle)}" />
    <meta property="og:description" content="${escAttr(safeDesc)}" />
    <meta property="og:image" content="${ogImg}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="${ogImg}" />
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;800&display=swap" rel="stylesheet">
    <script defer src="/js/sp-analytics.js"></script>
    <style>
        :root { --bg: #05070a; --surface: rgba(15, 23, 42, 0.72); --accent: #3b82f6; --text: #f8fafc; --muted: #94a3b8; }
        * { box-sizing: border-box; }
        body { background: var(--bg); color: var(--text); font-family: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif; margin: 0; line-height: 1.75; }
        .nav { padding: 16px 32px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.08); background: rgba(5,7,10,0.88); backdrop-filter: blur(12px); position: sticky; top: 0; z-index: 100; }
        .logo { font-weight: 800; font-size: 1.4rem; color: white; text-decoration: none; display: flex; align-items: center; gap: 10px; }
        .lang-switch { display: flex; gap: 8px; }
        .lang-btn { border: 1px solid rgba(255,255,255,0.25); color: var(--muted); padding: 5px 11px; border-radius: 6px; text-decoration: none; font-weight: 700; font-size: 0.85rem; }
        .lang-btn.active { background: #fff; color: #020617; border-color: #fff; }
        .container { max-width: 960px; margin: 50px auto 70px; padding: 0 20px; }
        h1 { font-size: 2.7rem; margin: 0 0 16px; line-height: 1.2; text-align: center; background: linear-gradient(135deg, #00f3ff, #3b82f6, #a855f7); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .subtitle { color: var(--muted); font-size: 1.12rem; max-width: 760px; margin: 0 auto 36px; text-align: center; }
        .table-wrap { overflow-x: auto; background: var(--surface); border: 1px solid rgba(255,255,255,0.08); border-radius: 18px; }
        table { width: 100%; border-collapse: collapse; text-align: left; }
        th { padding: 16px; background: rgba(15,23,42,0.92); border-bottom: 1px solid rgba(255,255,255,0.12); }
        .faq-card { background: var(--surface); border: 1px solid rgba(255,255,255,0.08); border-radius: 14px; padding: 20px; margin-bottom: 14px; }
        .faq-card h3 { margin: 0 0 8px; color: #fff; font-size: 1.1rem; }
        .faq-card p { margin: 0; color: var(--muted); font-size: 0.96rem; }
        .cta-box { text-align: center; margin: 46px 0 36px; padding: 38px 22px; background: linear-gradient(135deg, rgba(59,130,246,0.12), rgba(168,85,247,0.12)); border-radius: 20px; border: 1px solid rgba(59,130,246,0.25); }
        .cta-btn { display: inline-block; background: linear-gradient(135deg, #00f3ff, #3b82f6, #a855f7); color: #020617; padding: 15px 40px; border-radius: 999px; font-size: 1.1rem; font-weight: 800; text-decoration: none; text-transform: uppercase; letter-spacing: 1px; }
        .footer-nav { margin-top: 40px; padding-top: 22px; border-top: 1px solid rgba(255,255,255,0.08); display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; }
        .footer-nav a { color: #38bdf8; text-decoration: none; padding: 7px 14px; border-radius: 8px; background: rgba(56,189,248,0.08); font-size: 0.92rem; }
        @media (max-width: 640px) { .nav { padding: 14px 16px; } h1 { font-size: 1.9rem; } }
    </style>
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "inLanguage": "fr",
      "mainEntity": [
        {
          "@type": "Question",
          "name": "Pourquoi choisir Studios-Pro plutôt que ${esc(comp.targetSoftware)} ?",
          "acceptedAnswer": { "@type": "Answer", "text": "Studios-Pro fonctionne à 100 % dans votre navigateur sans téléchargement, avec traitement GPU local privé sur Windows, Mac, iPad et Chromebook et exportations STL, OBJ, 3MF, DXF et G-Code." }
        },
        {
          "@type": "Question",
          "name": "Studios-Pro est-il gratuit ?",
          "acceptedAnswer": { "@type": "Answer", "text": "Oui, la création 3D et l'aperçu WebAR sur les 28+ studios sont gratuits avec 1 export d'essai STL vérifié, et l'abonnement Pro coûte 10 $ USD/mois pour des exports illimités (.3MF Bambu AMS, STL HD, DXF, G-Code) et une licence commerciale." }
        }
      ]
    }
    </script>
</head>
<body>
    <nav class="nav">
        <a href="/fr/" class="logo"><img src="/logo_icon_64.png" width="30" height="30" style="border-radius:6px;" alt="Logo Studios-Pro">Studios-Pro</a>
        <div class="lang-switch">
            <a href="/${pagePath}" hreflang="en" class="lang-btn">EN</a>
            <a href="/fr/${pagePath}" hreflang="fr" class="lang-btn active">FR</a>
        </div>
    </nav>
    <main class="container">
        <h1>${comp.h1Fr}</h1>
        <p class="subtitle">${comp.leadFr}</p>
        <div class="table-wrap">
            <table>
                <thead><tr><th>Fonctionnalité</th><th style="color:#00f3ff;">Studios-Pro (Web)</th><th style="color:#94a3b8;">${comp.targetSoftware}</th></tr></thead>
                <tbody>${rows}</tbody>
            </table>
        </div>
        <section style="margin-top:44px;">
            <h2 style="text-align:center;color:#38bdf8;">Questions Fréquentes</h2>
            <div class="faq-card"><h3>Pourquoi choisir Studios-Pro plutôt que ${comp.targetSoftware} ?</h3><p>Studios-Pro fonctionne à 100 % dans votre navigateur sans téléchargement, avec traitement GPU local privé sur Windows, Mac, iPad et Chromebook et exportations STL, OBJ, 3MF, DXF et G-Code.</p></div>
            <div class="faq-card"><h3>Studios-Pro est-il gratuit ?</h3><p>Oui, la création 3D et l'aperçu WebAR sur les 28+ studios sont gratuits avec 1 export d'essai STL vérifié, et l'abonnement Pro coûte 10 $ USD/mois pour des exports illimités (.3MF Bambu AMS, STL HD, DXF, G-Code) et une licence commerciale.</p></div>
        </section>
        <div class="cta-box">
            <a href="/?ref=${comp.ref}" class="cta-btn" onclick="try{localStorage.setItem('sp_lang','fr');}catch(_){}">Lancer l'Outil Gratuit</a>
        </div>
        <nav class="footer-nav" aria-label="Navigation Française">
            <a href="/fr/">Accueil Français</a>
            <a href="/fr/blog/">Tutoriels FR</a>
            <a href="/fr/faq">FAQ FR</a>
            <a href="/${pagePath}" hreflang="en">English Comparison</a>
        </nav>
    </main>
</body>
</html>`;
};

const generateFrenchHomeHtml = () => {
  const topToolsLinks = nicheTools.map(t => `<a href="/fr/tools/${t.id}" class="pill-link">${t.h1Fr.replace(/\| Studios-Pro/g, '').trim()}</a>`).join('\n            ');
  const compareLinks = comparisons.map(c => `<a href="/fr/compare/${c.id}" class="pill-link">${c.h1Fr}</a>`).join('\n            ');
  return `<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Studios-Pro | 28+ Studios Gratuits : 3D, 3MF, Avatars, DXF/SVG, Architecture &amp; Musique</title>
    <meta name="description" content="Suite tout-en-un dans le navigateur : Avatars 3D, 3MF Bambu AMS, Filament Art, Dessin, DXF/SVG/CNC, Architecture 3D, Mécanique, Bijoux, Musique 4D &amp; WebAR. 100 % local.">
    <link rel="icon" type="image/png" href="/logo_icon_64.png">
    <link rel="apple-touch-icon" href="/logo_studios_pro.png">
    <link rel="canonical" href="https://studios-pro.com/fr/" />
    <link rel="alternate" hreflang="fr" href="https://studios-pro.com/fr/" />
    <link rel="alternate" hreflang="en" href="https://studios-pro.com/" />
    <link rel="alternate" hreflang="x-default" href="https://studios-pro.com/" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="fr_FR" />
    <meta property="og:locale:alternate" content="en_US" />
    <meta property="og:url" content="https://studios-pro.com/fr/" />
    <meta property="og:title" content="Studios-Pro | 28+ Studios Gratuits : 3D, 3MF, Avatars, DXF/SVG, Architecture &amp; Musique" />
    <meta property="og:description" content="Suite tout-en-un dans le navigateur : Avatars 3D, 3MF Bambu AMS, Filament Art, Dessin, DXF/SVG/CNC, Architecture 3D, Mécanique, Bijoux, Musique 4D &amp; WebAR. 100 % local." />
    <meta property="og:image" content="https://studios-pro.com/og_banner.jpg" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;800&display=swap" rel="stylesheet">
    <script defer src="/js/sp-analytics.js"></script>
    <style>
        :root { --bg: #020617; --surface: rgba(15, 23, 42, 0.78); --accent: #38bdf8; --text: #f8fafc; --muted: #94a3b8; }
        * { box-sizing: border-box; }
        body { margin: 0; background: var(--bg); color: var(--text); font-family: 'Outfit', -apple-system, BlinkMacSystemFont, sans-serif; line-height: 1.7; }
        .nav { padding: 16px 32px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.08); background: rgba(2,6,23,0.88); backdrop-filter: blur(12px); position: sticky; top: 0; z-index: 100; }
        .logo { font-weight: 800; font-size: 1.4rem; color: #fff; text-decoration: none; display: flex; align-items: center; gap: 10px; }
        .nav-right { display: flex; align-items: center; gap: 12px; }
        .lang-btn { border: 1px solid rgba(255,255,255,0.22); color: var(--muted); padding: 5px 11px; border-radius: 7px; text-decoration: none; font-weight: 700; font-size: 0.85rem; }
        .lang-btn.active { background: #fff; color: #020617; border-color: #fff; }
        .container { max-width: 1120px; margin: 48px auto 72px; padding: 0 20px; }
        .hero { text-align: center; margin-bottom: 52px; }
        h1 { font-size: 3rem; margin: 0 0 16px; line-height: 1.15; background: linear-gradient(135deg, #00f3ff, #3b82f6, #a855f7); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
        .lead { color: var(--muted); font-size: 1.18rem; max-width: 820px; margin: 0 auto 28px; }
        .cta-btn { display: inline-block; background: linear-gradient(135deg, #00f3ff, #3b82f6, #a855f7); color: #020617; padding: 16px 42px; border-radius: 999px; font-weight: 800; font-size: 1.1rem; text-decoration: none; text-transform: uppercase; letter-spacing: 0.8px; box-shadow: 0 12px 35px rgba(56,189,248,0.3); }
        .studios-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 20px; margin-top: 24px; }
        .studio-card { background: var(--surface); border: 1px solid rgba(255,255,255,0.08); border-radius: 18px; padding: 22px; text-decoration: none; color: inherit; transition: 0.2s; display: block; }
        .studio-card:hover { border-color: var(--accent); transform: translateY(-3px); }
        .studio-card h3 { margin: 0 0 8px; color: #fff; font-size: 1.18rem; }
        .studio-card p { margin: 0; color: var(--muted); font-size: 0.94rem; }
        .section-title { font-size: 1.65rem; color: #38bdf8; margin: 52px 0 16px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 10px; }
        .pill-wrap { display: flex; flex-wrap: wrap; gap: 10px; }
        .pill-link { color: #e2e8f0; text-decoration: none; padding: 8px 14px; border-radius: 10px; background: rgba(15,23,42,0.85); border: 1px solid rgba(255,255,255,0.1); font-size: 0.9rem; transition: 0.2s; }
        .pill-link:hover { border-color: var(--accent); color: var(--accent); }
        @media (max-width: 640px) { .nav { padding: 14px 16px; } h1 { font-size: 2rem; } }
    </style>
    <script type="application/ld+json">
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      "name": "Studios-Pro",
      "inLanguage": "fr",
      "url": "https://studios-pro.com/fr/",
      "applicationCategory": "DesignApplication",
      "operatingSystem": "Web",
      "description": "Suite créative tout-en-un de 28+ studios dans le navigateur : Avatars & Figurines 3D depuis photo, 3MF Multi-Couleurs (Bambu AMS), Filament Painting (alternative HueForge), Dessin & DXF/SVG/CNC, Architecture 3D, Engrenages Mécaniques, Bijoux, Musique 4D et WebAR.",
      "offers": [
        { "@type": "Offer", "name": "Gratuit", "price": "0.00", "priceCurrency": "USD" },
        { "@type": "Offer", "name": "Premium", "price": "10.00", "priceCurrency": "USD" }
      ]
    }
    </script>
</head>
<body>
    <nav class="nav">
        <a href="/fr/" class="logo"><img src="/logo_icon_64.png" width="32" height="32" style="border-radius:8px;" alt="Logo Studios-Pro">Studios-Pro</a>
        <div class="nav-right">
            <a href="/fr/tools/" class="lang-btn">Outils</a>
            <a href="/fr/blog/" class="lang-btn">Tutoriels</a>
            <a href="/fr/faq" class="lang-btn">FAQ</a>
            <a href="/" hreflang="en" class="lang-btn">EN</a>
            <a href="/fr/" hreflang="fr" class="lang-btn active">FR</a>
        </div>
    </nav>
    <main class="container">
        <header class="hero">
            <h1>Studios-Pro — 28+ Studios Pro : 3D, 3MF, Avatars, DXF/SVG, Architecture &amp; Musique</h1>
            <p class="lead">Un seul navigateur pour tout créer : Avatars &amp; figurines 3D depuis photo, Colorateur 3MF Bambu AMS, Filament Painting (alternative gratuite à HueForge), Dessin vectoriel SVG/DXF/CNC, Architecture 3D, Engrenages mécaniques, Bijoux 3D, Musique 4D et WebAR mobile. Zéro installation, 100 % privé.</p>
            <a href="/" class="cta-btn" onclick="try{localStorage.setItem('sp_lang','fr');}catch(_){}">Lancer les 28+ Studios en Français</a>
        </header>

        <h2 class="section-title">Studios Phares Multi-Domaines en Ligne</h2>
        <div class="studios-grid">
            <a href="/?ref=avatar" class="studio-card" onclick="try{localStorage.setItem('sp_lang','fr');}catch(_){}"><h3>🧑‍🚀 Avatar 3D Studio v12 (Photo → Figurine 3D)</h3><p>24 modèles ultra-réalistes, sculpture IA/Caméra, 4 lavis AO, coupe Z-SLICE, Time-Lapse AMS .WEBM 9:16 et export 3MF/STL/GLB/HTML.</p></a>
            <a href="/?ref=desp" class="studio-card" onclick="try{localStorage.setItem('sp_lang','fr');}catch(_){}"><h3>🏡 Design Pro Studio v4 (Plans 2D &amp; Intérieurs 3D PBR)</h3><p>Écran scindé 2D CAO + 3D PBR, magnétisme mural, ombres solaires jour/nuit, devis m², export GLB/STL/SVG et WebAR 1:1.</p></a>
            <a href="/?ref=filament-painting-studio" class="studio-card" onclick="try{localStorage.setItem('sp_lang','fr');}catch(_){}"><h3>🎨 Filament Painting Studio (Alternative HueForge)</h3><p>Simulation optique TD Kubelka-Munk, calibration Caméra TD smartphone, 266+ bobines et export 3MF auto-swap Bambu Studio / OrcaSlicer.</p></a>
            <a href="/?ref=painter" class="studio-card" onclick="try{localStorage.setItem('sp_lang','fr');}catch(_){}"><h3>🖌️ Colorateur 3MF Multi-Couleurs (Bambu AMS)</h3><p>Peignez vos fichiers STL et 3MF en ligne avec IA Auto-Color, remplissage intelligent, calcul de purge et export 3MF multi-pièces.</p></a>
            <a href="/?ref=arp1" class="studio-card" onclick="try{localStorage.setItem('sp_lang','fr');}catch(_){}"><h3>🏛️ Architect Pro 1 &amp; 2 (Plans &amp; Maison 3D)</h3><p>Dessinez des plans de maison 2D, agencez vos pièces et explorez vos projets d'architecture 3D directement dans le navigateur.</p></a>
            <a href="/?ref=dfx" class="studio-card" onclick="try{localStorage.setItem('sp_lang','fr');}catch(_){}"><h3>✏️ Dessin, ArtGen IA, DXF, SVG &amp; Laser CNC</h3><p>Créez des logos et dessins vectoriels, éditez des plans AutoCAD DXF par calque et générez du G-Code laser et fraiseuse CNC.</p></a>
            <a href="/?ref=mechgen" class="studio-card" onclick="try{localStorage.setItem('sp_lang','fr');}catch(_){}"><h3>⚙️ Mécanique, Horlogerie &amp; Bijoux 3D</h3><p>Générez des engrenages à développante, mouvements horlogers, boîtes Cryptex et bagues 3D sur mesure en DXF, SVG et STL.</p></a>
            <a href="/?ref=musc" class="studio-card" onclick="try{localStorage.setItem('sp_lang','fr');}catch(_){}"><h3>🎵 4D Music Composer &amp; Visualiseur Audio</h3><p>Composez avec un synthétiseur polyphonique et séquenceur de boucles accompagnés de visualiseurs 3D/4D réactifs au son.</p></a>
            <a href="/?ref=coaster" class="studio-card" onclick="try{localStorage.setItem('sp_lang','fr');}catch(_){}"><h3>📱 Sous-Verres QR Wi-Fi 3D &amp; WebAR</h3><p>Générez des sous-verres QR scannables (3MF/STL/DXF) et projetez n'importe quel modèle 3D à taille réelle sur téléphone en WebAR.</p></a>
        </div>

        <h2 class="section-title">Outils Spécialisés 3D, Avatars, Architecture, DXF/SVG, Mécanique &amp; Musique</h2>
        <div class="pill-wrap">
            <a href="/fr/tools/base-donnees-td-filaments" class="pill-link" style="border-color:rgba(56,189,248,0.45);color:#38bdf8;font-weight:700;">📊 Base de Données TD 266 Filaments (Gratuit)</a>
            <a href="/fr/tools/bambu-ams-purge-cost-calculator" class="pill-link" style="border-color:rgba(168,85,247,0.45);color:#c084fc;font-weight:700;">🧮 Calculateur Purge Bambu AMS &amp; STL</a>
            <a href="/fr/tools/laser-kerf-cnc-feeds-calculator" class="pill-link" style="border-color:rgba(16,185,129,0.45);color:#34d399;font-weight:700;">⚡ Calculateur Kerf Laser &amp; CNC</a>
            <a href="/fr/tools/ring-size-mm-3d-print-converter" class="pill-link" style="border-color:rgba(245,158,11,0.45);color:#fbbf24;font-weight:700;">💍 Convertisseur Taille Bague mm</a>
            ${topToolsLinks}
        </div>

        <h2 class="section-title">Comparatifs Logiciels Gratuits en Ligne</h2>
        <div class="pill-wrap">
            ${compareLinks}
        </div>

        <h2 class="section-title">Ressources, Galerie, Règles &amp; Confidentialité</h2>
        <div class="pill-wrap">
            <a href="/fr/showcase/" class="pill-link" style="border-color:rgba(56,189,248,0.45);color:#38bdf8;font-weight:700;">✨ Galerie 3D Showcase</a>
            <a href="/fr/changelog" class="pill-link">🚀 Nouveautés &amp; Changelog</a>
            <a href="/fr/embed" class="pill-link">🧩 Widget Embed 3D</a>
            <a href="/fr/extensions" class="pill-link">🌐 Extensions Chrome / Edge</a>
            <a href="/fr/blog/" class="pill-link">Tutoriels &amp; Guides FR</a>
            <a href="/fr/faq" class="pill-link">Foire Aux Questions (FAQ)</a>
            <a href="/apps/rules/?lang=fr" class="pill-link">Règles du Site &amp; Licence Commerciale</a>
            <a href="/privacy.html?lang=fr" class="pill-link">Politique de Confidentialité (RGPD / Loi 25)</a>
            <a href="/" hreflang="en" class="pill-link">English Version (studios-pro.com)</a>
        </div>
    </main>
</body>
</html>`;
};

// =========================================================================
// VIRAL FREE LINK-MAGNET: 276 COMMERCIAL FILAMENT TD DATABASE (EN + FR)
// Sourced directly from public/apps/filament-painting-studio/js/catalog-td.js
// =========================================================================
function parseCommercialSpools() {
  const srcPath = path.join(__dirname, 'public/apps/filament-painting-studio/js/catalog-td.js');
  if (!fs.existsSync(srcPath)) return [];
  const raw = fs.readFileSync(srcPath, 'utf8');
  const re = /\[\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*'(#[0-9a-fA-F]{6})'\s*,\s*([0-9.]+)\s*\]/g;
  const seen = new Set();
  const spools = [];
  let m;
  while ((m = re.exec(raw)) !== null) {
    const brand = m[1].trim();
    const name = m[2].trim();
    const hex = m[3].toUpperCase();
    const td = parseFloat(m[4]);
    const key = `${brand}|${name}`;
    if (seen.has(key) || !Number.isFinite(td)) continue;
    seen.add(key);
    spools.push({ brand, name, hex, td });
  }
  return spools;
}

function generateFilamentTdDatabasePage(spools, lang) {
  const isFr = lang === 'fr';
  const count = spools.length;
  const brands = Array.from(new Set(spools.map(s => s.brand))).sort();
  const urlEn = 'https://studios-pro.com/tools/filament-td-database';
  const urlFr = 'https://studios-pro.com/fr/tools/base-donnees-td-filaments';
  const pageUrl = isFr ? urlFr : urlEn;
  const title = isFr
    ? `Base TD ${count} Filaments 3D (HueForge & Bambu AMS) | Studios-Pro`
    : `${count} Filament TD Database (HueForge & Bambu AMS) | Studios-Pro`;
  const desc = isFr
    ? `Base gratuite et filtrable de ${count} bobines (Bambu Lab, Polymaker, Sunlu, eSUN, Prusament) avec Distance de Transmission (TD mm) et codes HEX pour Filament Painting.`
    : `Free searchable database of ${count} commercial 3D printer filaments (Bambu Lab, Polymaker, Sunlu, eSUN, Prusament) with Transmission Distance (TD mm) & HEX codes.`;

  const escHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const getBand = (td) => (td <= 1.5 ? 'opaque' : td <= 4.5 ? 'mid' : 'trans');
  const getRoleLabel = (td) => {
    if (td <= 1.5) return isFr ? 'Base opaque / Ombres' : 'Opaque Base / Shadows';
    if (td <= 4.5) return isFr ? 'Dégradé intermédiaire' : 'Mid-Tone Optical Blend';
    return isFr ? 'Translucide / Hautes lumières' : 'Translucent / Highlights';
  };

  const rowsHtml = spools.map((s) => {
    const band = getBand(s.td);
    const searchStr = escAttr(`${s.brand} ${s.name} ${s.hex}`.toLowerCase());
    return `        <tr data-brand="${escAttr(s.brand)}" data-band="${band}" data-td="${s.td}" data-q="${searchStr}">
          <td><span class="swatch" style="background:${s.hex};" title="${s.hex}"></span><strong>${escHtml(s.brand)}</strong></td>
          <td>${escHtml(s.name)}</td>
          <td><button type="button" class="hex-btn" data-hex="${s.hex}" title="${isFr ? 'Copier HEX' : 'Copy HEX'}">${s.hex}</button></td>
          <td><span class="td-badge td-${band}">${s.td.toFixed(1)} mm</span></td>
          <td class="role-cell">${getRoleLabel(s.td)}</td>
        </tr>`;
  }).join('\n');

  const brandOptions = brands.map(b => `<option value="${escAttr(b)}">${escHtml(b)} (${spools.filter(s => s.brand === b).length})</option>`).join('');

  return `<!DOCTYPE html>
<html lang="${isFr ? 'fr' : 'en'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <meta name="description" content="${escAttr(desc)}">
  <link rel="icon" type="image/png" href="/logo_icon_64.png">
  <link rel="canonical" href="${pageUrl}">
  <link rel="alternate" hreflang="en" href="${urlEn}">
  <link rel="alternate" hreflang="fr" href="${urlFr}">
  <link rel="alternate" hreflang="x-default" href="${urlEn}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="${isFr ? 'fr_FR' : 'en_US'}">
  <meta property="og:locale:alternate" content="${isFr ? 'en_US' : 'fr_FR'}">
  <meta property="og:url" content="${pageUrl}">
  <meta property="og:title" content="${escAttr(title)}">
  <meta property="og:description" content="${escAttr(desc)}">
  <meta property="og:image" content="https://studios-pro.com/og_filament_painting_studio.jpg">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escAttr(title)}">
  <meta name="twitter:description" content="${escAttr(desc)}">
  <meta name="twitter:image" content="https://studios-pro.com/og_filament_painting_studio.jpg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800&display=swap" rel="stylesheet">
  <script defer src="/js/sp-analytics.js"></script>
  <script type="application/ld+json">
  [
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      "name": "${escJson(title)}",
      "description": "${escJson(desc)}",
      "url": "${pageUrl}",
      "inLanguage": "${isFr ? 'fr' : 'en'}",
      "isAccessibleForFree": true,
      "creator": { "@type": "Organization", "name": "Studios-Pro", "url": "https://studios-pro.com" },
      "keywords": ["Filament Transmission Distance", "HueForge TD values", "Bambu Lab PLA TD", "Polymaker TD", "3D Filament Painting", "Kubelka-Munk optical blending"]
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "${isFr ? 'Accueil' : 'Home'}", "item": "${isFr ? 'https://studios-pro.com/fr/' : 'https://studios-pro.com/'}" },
        { "@type": "ListItem", "position": 2, "name": "${isFr ? 'Outils' : 'Tools'}", "item": "${isFr ? 'https://studios-pro.com/fr/tools/' : 'https://studios-pro.com/tools/'}" },
        { "@type": "ListItem", "position": 3, "name": "${isFr ? 'Base TD Filaments' : 'Filament TD Database'}", "item": "${pageUrl}" }
      ]
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": [
        {
          "@type": "Question",
          "name": "${isFr ? 'Qu’est-ce que la Distance de Transmission (TD) d’un filament 3D ?' : 'What is Filament Transmission Distance (TD) in 3D printing?'}",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "${isFr ? 'La Distance de Transmission (TD, en millimètres) mesure l’épaisseur de filament à travers laquelle la lumière passe avant que la couleur ne devienne pleinement opaque. Un TD faible (0,4–1,5 mm) bloque la lumière rapidement ; un TD élevé (4,5–10 mm) crée des dégradés optiques doux dans HueForge et Studios-Pro Filament Painting Studio.' : 'Transmission Distance (TD, measured in millimeters) indicates how deeply light passes through a filament before it reaches full opacity. Low TD (0.4–1.5 mm) creates sharp opaque shadows; high TD (4.5–10 mm) creates smooth optical color blends in HueForge and Studios-Pro Filament Painting Studio.'}"
          }
        },
        {
          "@type": "Question",
          "name": "${isFr ? 'Comment mesurer le TD d’une bobine qui n’est pas dans la liste ?' : 'How can I measure the TD of a custom spool not listed here?'}",
          "acceptedAnswer": {
            "@type": "Answer",
            "text": "${isFr ? 'Utilisez gratuitement notre Calibrateur Caméra TD intégré dans Studios-Pro Filament Painting Studio : photographiez une cale de calibration imprimée en 3D avec votre smartphone et obtenez la valeur TD exacte en quelques secondes.' : 'Use the built-in free Smartphone Camera TD Calibrator inside Studios-Pro Filament Painting Studio to photograph a 3D-printed step wedge and compute your exact spool TD in seconds without extra hardware.'}"
          }
        }
      ]
    }
  ]
  </script>
  <style>
    :root { --bg:#030712; --surface:#0f172a; --card:rgba(15,23,42,0.78); --accent:#38bdf8; --text:#f8fafc; --muted:#94a3b8; }
    * { box-sizing:border-box; }
    body { margin:0; background:var(--bg); color:var(--text); font-family:'Outfit',system-ui,sans-serif; line-height:1.65; }
    .nav { padding:14px 28px; display:flex; justify-content:space-between; align-items:center; gap:12px; border-bottom:1px solid rgba(255,255,255,0.08); background:rgba(3,7,18,0.92); backdrop-filter:blur(12px); position:sticky; top:0; z-index:100; }
    .logo { display:flex; align-items:center; gap:10px; color:#fff; font-weight:800; font-size:1.3rem; text-decoration:none; }
    .nav-right { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
    .lang-btn { border:1px solid rgba(255,255,255,0.22); color:var(--muted); padding:5px 11px; border-radius:7px; text-decoration:none; font-weight:700; font-size:0.84rem; }
    .lang-btn.active { background:#fff; color:#020617; border-color:#fff; }
    .cta-nav { background:linear-gradient(135deg,#06b6d4,#3b82f6); color:#020617; padding:7px 14px; border-radius:9px; text-decoration:none; font-weight:800; font-size:0.86rem; }
    .wrap { max-width:1180px; margin:38px auto 72px; padding:0 18px; }
    .hero { text-align:center; margin-bottom:32px; }
    .pill-tag { display:inline-block; padding:5px 14px; border-radius:999px; background:rgba(56,189,248,0.14); border:1px solid rgba(56,189,248,0.35); color:#38bdf8; font-size:0.84rem; font-weight:700; margin-bottom:14px; }
    h1 { font-size:clamp(1.9rem,4vw,2.9rem); margin:0 0 12px; line-height:1.18; background:linear-gradient(135deg,#00f3ff,#38bdf8,#a855f7); -webkit-background-clip:text; -webkit-text-fill-color:transparent; }
    .lead { color:var(--muted); max-width:780px; margin:0 auto 22px; font-size:1.08rem; }
    .hero-ctas { display:flex; gap:12px; justify-content:center; flex-wrap:wrap; }
    .btn-primary { display:inline-block; background:linear-gradient(135deg,#00f3ff,#3b82f6,#8b5cf6); color:#020617; padding:12px 26px; border-radius:999px; font-weight:800; text-decoration:none; font-size:0.96rem; box-shadow:0 8px 26px rgba(56,189,248,0.28); }
    .btn-secondary { display:inline-block; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.18); color:#fff; padding:12px 22px; border-radius:999px; font-weight:700; text-decoration:none; font-size:0.94rem; }
    .controls { display:grid; grid-template-columns:2fr 1.2fr 1.2fr 1fr; gap:12px; background:var(--card); border:1px solid rgba(255,255,255,0.09); border-radius:16px; padding:16px; margin-bottom:16px; }
    .controls input, .controls select { width:100%; padding:10px 14px; border-radius:10px; border:1px solid rgba(255,255,255,0.14); background:#020617; color:#f8fafc; font-family:inherit; font-size:0.94rem; outline:none; }
    .controls input:focus, .controls select:focus { border-color:var(--accent); }
    .stats-bar { display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px; color:var(--muted); font-size:0.9rem; }
    .table-wrap { overflow-x:auto; background:var(--card); border:1px solid rgba(255,255,255,0.09); border-radius:16px; }
    table { width:100%; border-collapse:collapse; text-align:left; font-size:0.94rem; }
    th { padding:14px 16px; background:rgba(2,6,23,0.92); color:#cbd5e1; font-size:0.84rem; text-transform:uppercase; letter-spacing:0.6px; border-bottom:1px solid rgba(255,255,255,0.1); position:sticky; top:0; }
    td { padding:11px 16px; border-bottom:1px solid rgba(255,255,255,0.05); vertical-align:middle; }
    tr:hover td { background:rgba(56,189,248,0.06); }
    .swatch { display:inline-block; width:20px; height:20px; border-radius:6px; border:1px solid rgba(255,255,255,0.28); vertical-align:middle; margin-right:10px; box-shadow:0 2px 6px rgba(0,0,0,0.45); }
    .hex-btn { background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.14); color:#e2e8f0; padding:4px 9px; border-radius:7px; font-family:monospace; font-size:0.84rem; cursor:pointer; }
    .hex-btn:hover { border-color:#38bdf8; color:#38bdf8; }
    .td-badge { display:inline-block; padding:4px 10px; border-radius:999px; font-weight:800; font-size:0.84rem; }
    .td-opaque { background:rgba(148,163,184,0.18); color:#e2e8f0; border:1px solid rgba(148,163,184,0.35); }
    .td-mid { background:rgba(56,189,248,0.16); color:#38bdf8; border:1px solid rgba(56,189,248,0.38); }
    .td-trans { background:rgba(245,158,11,0.18); color:#fbbf24; border:1px solid rgba(245,158,11,0.38); }
    .role-cell { color:var(--muted); font-size:0.88rem; }
    .guide-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:18px; margin-top:42px; }
    .guide-card { background:var(--card); border:1px solid rgba(255,255,255,0.08); border-radius:16px; padding:22px; }
    .guide-card h2 { font-size:1.15rem; margin:0 0 8px; color:#38bdf8; }
    .guide-card p { margin:0; color:var(--muted); font-size:0.93rem; }
    .footer-links { margin-top:44px; padding-top:22px; border-top:1px solid rgba(255,255,255,0.08); display:flex; flex-wrap:wrap; gap:10px; justify-content:center; }
    .footer-links a { color:#38bdf8; text-decoration:none; padding:7px 14px; border-radius:8px; background:rgba(56,189,248,0.08); font-size:0.9rem; }
    @media (max-width:860px) { .controls { grid-template-columns:1fr 1fr; } }
    @media (max-width:560px) { .controls { grid-template-columns:1fr; } .nav { padding:12px 14px; } }
  </style>
</head>
<body>
  <nav class="nav">
    <a href="${isFr ? '/fr/' : '/'}" class="logo">
      <img src="/logo_icon_64.png" width="30" height="30" style="border-radius:6px;" alt="Studios-Pro Logo">
      Studios-Pro
    </a>
    <div class="nav-right">
      <a href="/tools/filament-td-database" hreflang="en" class="lang-btn ${isFr ? '' : 'active'}">EN</a>
      <a href="/fr/tools/base-donnees-td-filaments" hreflang="fr" class="lang-btn ${isFr ? 'active' : ''}">FR</a>
      <a href="/?ref=filament-painting-studio" class="cta-nav" ${isFr ? 'onclick="try{localStorage.setItem(\'sp_lang\',\'fr\');}catch(_){}"' : ''}>${isFr ? 'Ouvrir Filament Studio' : 'Open Filament Studio'}</a>
    </div>
  </nav>

  <main class="wrap">
    <header class="hero">
      <span class="pill-tag">${isFr ? `100 % Gratuit • ${count} Bobines Calibrées • HueForge & Bambu AMS` : `100% Free Reference • ${count} Verified Spools • HueForge & Bambu AMS`}</span>
      <h1>${isFr ? `Base de Données TD de ${count} Filaments 3D` : `${count} Commercial 3D Filament TD Database`}</h1>
      <p class="lead">${desc}</p>
      <div class="hero-ctas">
        <a href="/?ref=filament-painting-studio" class="btn-primary" ${isFr ? 'onclick="try{localStorage.setItem(\'sp_lang\',\'fr\');}catch(_){}"' : ''}>🎨 ${isFr ? 'Peindre avec ces Filaments (Gratuit)' : 'Paint with These Spools (Free HueForge Alt)'}</a>
        <a href="/?ref=painter" class="btn-secondary" ${isFr ? 'onclick="try{localStorage.setItem(\'sp_lang\',\'fr\');}catch(_){}"' : ''}>🖌️ ${isFr ? 'Colorateur 3MF Bambu AMS' : 'Multi-Color 3MF Painter'}</a>
      </div>
    </header>

    <section class="controls" aria-label="${isFr ? 'Filtres filaments' : 'Filter filaments'}">
      <input type="search" id="td-search" placeholder="${isFr ? 'Rechercher une marque, couleur ou code HEX (ex: Bambu Jade White, Matte, #00AE42)...' : 'Search brand, color name, or HEX (e.g. Bambu Jade White, PolyTerra, #00AE42)...'}">
      <select id="td-brand" aria-label="${isFr ? 'Marque' : 'Brand'}">
        <option value="all">${isFr ? `Toutes les marques (${brands.length})` : `All Brands (${brands.length})`}</option>
        ${brandOptions}
      </select>
      <select id="td-band" aria-label="${isFr ? 'Classe optique TD' : 'TD optical class'}">
        <option value="all">${isFr ? 'Toutes les opacités TD' : 'All TD Opacity Bands'}</option>
        <option value="opaque">${isFr ? 'Opaque / Ombres (≤ 1.5 mm)' : 'Opaque / Shadows (≤ 1.5 mm)'}</option>
        <option value="mid">${isFr ? 'Dégradé Moyen (1.5 – 4.5 mm)' : 'Mid-Blend (1.5 – 4.5 mm)'}</option>
        <option value="trans">${isFr ? 'Translucide / Clair (> 4.5 mm)' : 'Translucent / Highlights (> 4.5 mm)'}</option>
      </select>
      <select id="td-sort" aria-label="${isFr ? 'Trier par' : 'Sort by'}">
        <option value="default">${isFr ? 'Tri : Par marque' : 'Sort: By Brand'}</option>
        <option value="td-asc">${isFr ? 'TD : Plus opaque → Clair' : 'TD: Low → High (Opaque first)'}</option>
        <option value="td-desc">${isFr ? 'TD : Plus translucide → Opaque' : 'TD: High → Low (Translucent first)'}</option>
      </select>
    </section>

    <div class="stats-bar">
      <span id="td-count-label">${isFr ? `Affichage de ${count} sur ${count} bobines` : `Showing ${count} of ${count} commercial spools`}</span>
      <span id="td-copy-toast" style="color:#38bdf8;font-weight:700;"></span>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>${isFr ? 'Marque' : 'Brand'}</th>
            <th>${isFr ? 'Filament / Couleur' : 'Filament / Color Name'}</th>
            <th>HEX</th>
            <th>TD (mm)</th>
            <th>${isFr ? 'Rôle Optique (Couches 0.08 mm)' : 'Optical Blending Role (0.08 mm Layers)'}</th>
          </tr>
        </thead>
        <tbody id="td-tbody">
${rowsHtml}
        </tbody>
      </table>
    </div>

    <section class="guide-grid">
      <article class="guide-card">
        <h2>1. ${isFr ? 'Ombres Nettes (TD ≤ 1.5 mm)' : 'Crisp Shadows (TD ≤ 1.5 mm)'}</h2>
        <p>${isFr ? 'Les filaments noirs, charbon et mat à faible TD bloquent la lumière dès 2 à 4 couches. Utilisez-les toujours comme couche de base (0,00 – 0,60 mm) pour un contraste maximal.' : 'Low-TD blacks, charcoals, and matte darks block light within 2–4 layers. Always place them at the base (0.00–0.60 mm) for razor-sharp contrast.'}</p>
      </article>
      <article class="guide-card">
        <h2>2. ${isFr ? 'Transitions Douces (TD 1.5 – 4.5 mm)' : 'Smooth Gradients (TD 1.5 – 4.5 mm)'}</h2>
        <p>${isFr ? 'Les PLA standards et soie laissent transparaître la couche inférieure sur 4 à 10 couches (0,08 mm), créant automatiquement des teintes intermédiaires grâce à l’optique Kubelka-Munk.' : 'Standard and silk PLAs let lower colors bleed through across 4–10 thin layers (0.08 mm), creating natural intermediate shades via Kubelka-Munk optics.'}</p>
      </article>
      <article class="guide-card">
        <h2>3. ${isFr ? 'Calibrez Vos Bobines par Caméra' : 'Measure Your Own Spools by Camera'}</h2>
        <p>${isFr ? 'Vous avez un filament absent de cette liste ? Ouvrez notre Calibrateur Caméra TD gratuit dans Filament Painting Studio pour mesurer son TD exact avec votre téléphone.' : 'Own a spool not listed above? Open the free Smartphone Camera TD Calibrator inside Studios-Pro Filament Painting Studio to measure its exact TD in seconds.'}</p>
      </article>
    </section>

    <nav class="footer-links" aria-label="${isFr ? 'Navigation' : 'Related links'}">
      <a href="${isFr ? '/fr/' : '/'}">${isFr ? 'Accueil Studios-Pro' : 'Studios-Pro Home'}</a>
      <a href="${isFr ? '/fr/tools/' : '/tools/'}">${isFr ? 'Tous les Outils 3D' : 'All 3D & CNC Tools'}</a>
      <a href="${isFr ? '/fr/compare/free-alternative-to-hueforge' : '/compare/free-alternative-to-hueforge'}">${isFr ? 'Comparatif HueForge vs Studios-Pro' : 'HueForge vs Studios-Pro'}</a>
      <a href="${isFr ? '/fr/blog/filament-painting-studio' : '/blog/filament-painting-studio'}">${isFr ? 'Guide Filament Painting' : 'Filament Painting Guide'}</a>
      <a href="${isFr ? urlEn : urlFr}" hreflang="${isFr ? 'en' : 'fr'}">${isFr ? 'English TD Database' : 'Base TD en Français'}</a>
    </nav>
  </main>

  <script>
  (function () {
    var searchEl = document.getElementById('td-search');
    var brandEl = document.getElementById('td-brand');
    var bandEl = document.getElementById('td-band');
    var sortEl = document.getElementById('td-sort');
    var tbody = document.getElementById('td-tbody');
    var countEl = document.getElementById('td-count-label');
    var toastEl = document.getElementById('td-copy-toast');
    var rows = Array.prototype.slice.call(tbody.querySelectorAll('tr'));
    var total = rows.length;
    var isFr = ${isFr ? 'true' : 'false'};

    function updateTable() {
      var q = (searchEl.value || '').trim().toLowerCase();
      var brand = brandEl.value;
      var band = bandEl.value;
      var sort = sortEl.value;

      var sorted = rows.slice();
      if (sort === 'td-asc') sorted.sort(function (a, b) { return parseFloat(a.dataset.td) - parseFloat(b.dataset.td); });
      else if (sort === 'td-desc') sorted.sort(function (a, b) { return parseFloat(b.dataset.td) - parseFloat(a.dataset.td); });

      var visible = 0;
      var frag = document.createDocumentFragment();
      for (var i = 0; i < sorted.length; i++) {
        var tr = sorted[i];
        var ok = (brand === 'all' || tr.dataset.brand === brand) &&
                 (band === 'all' || tr.dataset.band === band) &&
                 (!q || tr.dataset.q.indexOf(q) !== -1);
        tr.style.display = ok ? '' : 'none';
        if (ok) visible++;
        frag.appendChild(tr);
      }
      tbody.appendChild(frag);
      countEl.textContent = isFr
        ? ('Affichage de ' + visible + ' sur ' + total + ' bobines')
        : ('Showing ' + visible + ' of ' + total + ' commercial spools');
    }

    searchEl.addEventListener('input', updateTable);
    brandEl.addEventListener('change', updateTable);
    bandEl.addEventListener('change', updateTable);
    sortEl.addEventListener('change', updateTable);

    var toastTimer = null;
    tbody.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('.hex-btn');
      if (!btn) return;
      var hex = btn.dataset.hex;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(hex).catch(function () {});
      } else {
        try {
          var ta = document.createElement('textarea');
          ta.value = hex; ta.style.position = 'fixed'; ta.style.opacity = '0';
          document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
        } catch (_) {}
      }
      toastEl.textContent = (isFr ? 'Copié : ' : 'Copied: ') + hex;
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toastEl.textContent = ''; toastTimer = null; }, 2200);
    });
  })();
  </script>
</body>
</html>`;
}

function generateHubIndexPage(kind, lang, spoolCount) {
  const isFr = lang === 'fr';
  const isTools = kind === 'tools';
  const pathEn = isTools ? '/tools/' : '/compare/';
  const pathFr = isTools ? '/fr/tools/' : '/fr/compare/';
  const pageUrl = 'https://studios-pro.com' + (isFr ? pathFr : pathEn);
  const title = isTools
    ? (isFr ? 'Tous les Outils 3D, Avatars, DXF/SVG, Architecture & Musique | Studios-Pro' : 'All Online 3D, Avatars, DXF/SVG, Architecture & Music Tools | Studios-Pro')
    : (isFr ? 'Comparatifs Logiciels 3D, Architecture & CAO Gratuits | Studios-Pro' : 'Free 3D, Architecture & CAD Software Alternatives | Studios-Pro');
  const desc = isTools
    ? (isFr ? `Explorez tous nos outils gratuits dans le navigateur : Avatars 3D, Base TD ${spoolCount} filaments, Filament Painting, 3MF Bambu AMS, DXF/SVG, Architecture 3D, Engrenages et Musique 4D.` : `Browse all free browser tools: 3D Avatars, ${spoolCount} Filament TD Database, HueForge alternative, Bambu AMS 3MF Painter, DXF/SVG, 3D Architecture, Gears & 4D Music.`)
    : (isFr ? 'Comparez Studios-Pro face à HeroForge, Meshy AI, HueForge, Planner 5D, Sweet Home 3D, AutoCAD, QCAD, Bambu Studio, SculptOK, Meshmixer, Vectric Aspire et LightBurn.' : 'Compare Studios-Pro against HeroForge, Meshy AI, HueForge, Planner 5D, Sweet Home 3D, AutoCAD, QCAD, Bambu Studio, SculptOK, Meshmixer, Vectric Aspire & LightBurn.');

  const featuredTd = isTools ? `
      <a href="${isFr ? '/fr/tools/base-donnees-td-filaments' : '/tools/filament-td-database'}" class="card featured">
        <span class="tag">${isFr ? 'BASE GRATUITE' : 'FREE DATABASE'}</span>
        <h2>${isFr ? `Base TD ${spoolCount} Filaments 3D` : `${spoolCount} Filament TD Database`}</h2>
        <p>${isFr ? 'Recherchez les valeurs de Transmission Distance (TD mm) et codes HEX pour Bambu Lab, Polymaker, Sunlu, eSUN et Prusament.' : 'Search Transmission Distance (TD mm) and HEX codes for Bambu Lab, Polymaker, Sunlu, eSUN, and Prusament spools.'}</p>
      </a>
      <a href="${isFr ? '/fr/tools/bambu-ams-purge-cost-calculator' : '/tools/bambu-ams-purge-cost-calculator'}" class="card featured">
        <span class="tag">${isFr ? 'CALCULATEUR + .STL' : 'CALCULATOR + .STL'}</span>
        <h2>${isFr ? 'Calculateur Purge Bambu AMS & Inspecteur STL' : 'Bambu AMS Purge Cost & STL Bed Fit'}</h2>
        <p>${isFr ? 'Estimez les déchets de purge, changements de bobines, coûts PLA et vérifiez la taille plateau A1 Mini / X1C.' : 'Compute filament swaps, flush waste grams, print cost, and verify 180mm / 256mm bed compatibility.'}</p>
      </a>
      <a href="${isFr ? '/fr/tools/laser-kerf-cnc-feeds-calculator' : '/tools/laser-kerf-cnc-feeds-calculator'}" class="card featured">
        <span class="tag">${isFr ? 'LASER & CNC' : 'LASER & CNC'}</span>
        <h2>${isFr ? 'Calculateur Kerf Laser & Vitesses CNC' : 'Laser Kerf & CNC Feeds Calculator'}</h2>
        <p>${isFr ? 'Calculez le jeu kerf exact pour bois/acrylique, la largeur d’encoche et la vitesse CO2 / Diode.' : 'Calculate press-fit kerf offsets for plywood, MDF & acrylic plus CO2 / diode laser speeds.'}</p>
      </a>
      <a href="${isFr ? '/fr/tools/ring-size-mm-3d-print-converter' : '/tools/ring-size-mm-3d-print-converter'}" class="card featured">
        <span class="tag">${isFr ? 'BIJOUX 3D' : 'JEWELRY CAD'}</span>
        <h2>${isFr ? 'Convertisseur Taille Bague US/EU/UK' : '3D Ring Size mm & Shrinkage'}</h2>
        <p>${isFr ? 'Convertissez US, EU, UK et JP en diamètre mm exact avec compensation retrait résine calcinable SLA.' : 'Convert US, EU, UK & JP ring sizes to exact millimeter STL scale with castable resin shrinkage.'}</p>
      </a>` : '';

  const cards = (isTools ? nicheTools : comparisons).map(item => `
      <a href="${isFr ? `/fr/${kind}/${item.id}` : `/${kind}/${item.id}`}" class="card">
        <h2>${isFr ? item.h1Fr : item.h1En}</h2>
        <p>${trimSeo(isFr ? item.descFr : item.descEn, 145)}</p>
      </a>`).join('');

  return `<!DOCTYPE html>
<html lang="${isFr ? 'fr' : 'en'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <meta name="description" content="${escAttr(desc)}">
  <link rel="icon" type="image/png" href="/logo_icon_64.png">
  <link rel="canonical" href="${pageUrl}">
  <link rel="alternate" hreflang="en" href="https://studios-pro.com${pathEn}">
  <link rel="alternate" hreflang="fr" href="https://studios-pro.com${pathFr}">
  <link rel="alternate" hreflang="x-default" href="https://studios-pro.com${pathEn}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${pageUrl}">
  <meta property="og:title" content="${escAttr(title)}">
  <meta property="og:description" content="${escAttr(desc)}">
  <meta property="og:image" content="https://studios-pro.com/og_banner.jpg">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;800&display=swap" rel="stylesheet">
  <script defer src="/js/sp-analytics.js"></script>
  <style>
    :root { --bg:#030712; --card:rgba(15,23,42,0.8); --accent:#38bdf8; --text:#f8fafc; --muted:#94a3b8; }
    * { box-sizing:border-box; }
    body { margin:0; background:var(--bg); color:var(--text); font-family:'Outfit',system-ui,sans-serif; line-height:1.65; }
    .nav { padding:14px 28px; display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid rgba(255,255,255,0.08); background:rgba(3,7,18,0.92); backdrop-filter:blur(12px); position:sticky; top:0; z-index:100; }
    .logo { display:flex; align-items:center; gap:10px; color:#fff; font-weight:800; font-size:1.3rem; text-decoration:none; }
    .nav-right { display:flex; gap:8px; align-items:center; }
    .lang-btn { border:1px solid rgba(255,255,255,0.22); color:var(--muted); padding:5px 11px; border-radius:7px; text-decoration:none; font-weight:700; font-size:0.84rem; }
    .lang-btn.active { background:#fff; color:#020617; border-color:#fff; }
    .wrap { max-width:1120px; margin:44px auto 72px; padding:0 18px; }
    h1 { font-size:clamp(1.9rem,4vw,2.8rem); margin:0 0 12px; background:linear-gradient(135deg,#00f3ff,#3b82f6,#a855f7); -webkit-background-clip:text; -webkit-text-fill-color:transparent; }
    .lead { color:var(--muted); font-size:1.08rem; max-width:760px; margin:0 0 34px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(290px,1fr)); gap:18px; }
    .card { display:block; text-decoration:none; color:inherit; background:var(--card); border:1px solid rgba(255,255,255,0.08); border-radius:16px; padding:22px; transition:0.2s; }
    .card:hover { border-color:var(--accent); transform:translateY(-3px); }
    .card.featured { border-color:rgba(56,189,248,0.5); background:linear-gradient(135deg,rgba(6,182,212,0.12),rgba(59,130,246,0.12)); }
    .tag { display:inline-block; padding:3px 10px; border-radius:999px; background:rgba(56,189,248,0.2); color:#38bdf8; font-size:0.75rem; font-weight:800; margin-bottom:8px; }
    .card h2 { margin:0 0 8px; font-size:1.15rem; color:#fff; line-height:1.35; }
    .card p { margin:0; color:var(--muted); font-size:0.92rem; }
  </style>
</head>
<body>
  <nav class="nav">
    <a href="${isFr ? '/fr/' : '/'}" class="logo"><img src="/logo_icon_64.png" width="30" height="30" style="border-radius:6px;" alt="Studios-Pro">Studios-Pro</a>
    <div class="nav-right">
      <a href="${pathEn}" hreflang="en" class="lang-btn ${isFr ? '' : 'active'}">EN</a>
      <a href="${pathFr}" hreflang="fr" class="lang-btn ${isFr ? 'active' : ''}">FR</a>
    </div>
  </nav>
  <main class="wrap">
    <h1>${isTools ? (isFr ? 'Tous les Outils 3D, 3MF & CNC en Ligne' : 'All Online 3D, 3MF & CNC Tools') : (isFr ? 'Alternatives Gratuites aux Logiciels 3D & CAO' : 'Free Online 3D & CAD Software Alternatives')}</h1>
    <p class="lead">${desc}</p>
    <div class="grid">${featuredTd}${cards}</div>
  </main>
</body>
</html>`;
}

// Setup directories
const viewerDir = path.join(__dirname, 'public/viewer');
const convertDir = path.join(__dirname, 'public/convert');
const toolsDir = path.join(__dirname, 'public/tools');
const compareDir = path.join(__dirname, 'public/compare');
const arViewerDir = path.join(__dirname, 'public/ar-viewer');
const cardsDir = path.join(__dirname, 'public/cards');
const frRootDir = path.join(__dirname, 'public/fr');
const frToolsDir = path.join(__dirname, 'public/fr/tools');
const frCompareDir = path.join(__dirname, 'public/fr/compare');

[viewerDir, convertDir, toolsDir, compareDir, arViewerDir, cardsDir, frRootDir, frToolsDir, frCompareDir].forEach(d => {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
});

// Generate EN + FR programmatic files (using mtime-preserving writeIfChanged!)
viewers.forEach(page => {
  writeIfChanged(path.join(viewerDir, `${page.id}.html`), template(page, 'viewer', false));
});

converters.forEach(page => {
  writeIfChanged(path.join(convertDir, `${page.id}.html`), template(page, 'convert', false));
});

nicheTools.forEach(page => {
  writeIfChanged(path.join(toolsDir, `${page.id}.html`), template(page, 'tools', true));
  writeIfChanged(path.join(frToolsDir, `${page.id}.html`), templateFrTool(page));
});

comparisons.forEach(comp => {
  writeIfChanged(path.join(compareDir, `${comp.id}.html`), compareTemplate(comp));
  writeIfChanged(path.join(frCompareDir, `${comp.id}.html`), templateFrCompare(comp));
});

arViewers.forEach(page => {
  writeIfChanged(path.join(arViewerDir, `${page.id}.html`), template(page, 'ar-viewer', false));
});

cardPages.forEach(page => {
  writeIfChanged(path.join(cardsDir, `${page.id}.html`), template(page, 'cards', false));
});

// Generate 276 Commercial Filament TD Database (EN + FR) + 4 Hub Index pages
const commercialSpools = parseCommercialSpools();
writeIfChanged(path.join(toolsDir, 'filament-td-database.html'), generateFilamentTdDatabasePage(commercialSpools, 'en'));
writeIfChanged(path.join(frToolsDir, 'base-donnees-td-filaments.html'), generateFilamentTdDatabasePage(commercialSpools, 'fr'));
writeIfChanged(path.join(toolsDir, 'index.html'), generateHubIndexPage('tools', 'en', commercialSpools.length));
writeIfChanged(path.join(compareDir, 'index.html'), generateHubIndexPage('compare', 'en', commercialSpools.length));
writeIfChanged(path.join(frToolsDir, 'index.html'), generateHubIndexPage('tools', 'fr', commercialSpools.length));
writeIfChanged(path.join(frCompareDir, 'index.html'), generateHubIndexPage('compare', 'fr', commercialSpools.length));

writeIfChanged(path.join(frRootDir, 'index.html'), generateFrenchHomeHtml());
console.log(`Generated EN/FR programmatic pages + 4 hub indexes + ${commercialSpools.length}-spool Filament TD Database (EN & FR)`);

// Helper: build genuine git commit timestamp index once so CI clean clones keep truthful per-URL <lastmod> dates
const fallbackDate = new Date().toISOString().split('T')[0];
const gitFileDates = new Map();
const gitDirDates = new Map();
try {
  const gitRaw = execSync('git log --name-only --format="COMMIT:%cs" -n 250', { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8');
  let curDate = fallbackDate;
  for (const rawLine of gitRaw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('COMMIT:')) {
      curDate = line.slice(7).trim() || fallbackDate;
      continue;
    }
    if (!gitFileDates.has(line)) gitFileDates.set(line, curDate);
    const parts = line.split('/');
    if (parts.length >= 3 && parts[0] === 'public' && parts[1] === 'apps') {
      const appDir = `public/apps/${parts[2]}/`;
      if (!gitDirDates.has(appDir)) gitDirDates.set(appDir, curDate);
    }
  }
} catch (_) {}

function fileLastMod(relPath, folderPrefix = null) {
  const norm = relPath.replace(/\\/g, '/');
  if (folderPrefix && gitDirDates.has(folderPrefix)) return gitDirDates.get(folderPrefix);
  if (gitFileDates.has(norm)) return gitFileDates.get(norm);
  try {
    const abs = path.join(__dirname, relPath);
    if (fs.existsSync(abs)) return fs.statSync(abs).mtime.toISOString().split('T')[0];
  } catch (_) {}
  return fallbackDate;
}

function makeUrlEntry(loc, lastmod, changefreq, priority, alternates = null) {
  let xhtml = '';
  if (alternates) {
    xhtml = `\n    <xhtml:link rel="alternate" hreflang="en" href="${alternates.en}" />\n    <xhtml:link rel="alternate" hreflang="fr" href="${alternates.fr}" />\n    <xhtml:link rel="alternate" hreflang="x-default" href="${alternates.en}" />`;
  }
  return `  <url>
    <loc>${loc}</loc>${xhtml}
    <lastmod>${lastmod}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>\n`;
}

// Build complete, deduplicated, hreflang-annotated sitemap.xml
let entries = '';

// Core EN & FR hubs
entries += makeUrlEntry('https://studios-pro.com/', fileLastMod('index.html'), 'weekly', '1.0', { en: 'https://studios-pro.com/', fr: 'https://studios-pro.com/fr/' });
entries += makeUrlEntry('https://studios-pro.com/fr/', fileLastMod('public/fr/index.html'), 'weekly', '0.95', { en: 'https://studios-pro.com/', fr: 'https://studios-pro.com/fr/' });
entries += makeUrlEntry('https://studios-pro.com/tools/', fileLastMod('public/tools/index.html'), 'weekly', '0.9', { en: 'https://studios-pro.com/tools/', fr: 'https://studios-pro.com/fr/tools/' });
entries += makeUrlEntry('https://studios-pro.com/fr/tools/', fileLastMod('public/fr/tools/index.html'), 'weekly', '0.85', { en: 'https://studios-pro.com/tools/', fr: 'https://studios-pro.com/fr/tools/' });
entries += makeUrlEntry('https://studios-pro.com/compare/', fileLastMod('public/compare/index.html'), 'monthly', '0.85', { en: 'https://studios-pro.com/compare/', fr: 'https://studios-pro.com/fr/compare/' });
entries += makeUrlEntry('https://studios-pro.com/fr/compare/', fileLastMod('public/fr/compare/index.html'), 'monthly', '0.8', { en: 'https://studios-pro.com/compare/', fr: 'https://studios-pro.com/fr/compare/' });
entries += makeUrlEntry('https://studios-pro.com/tools/filament-td-database', fileLastMod('public/tools/filament-td-database.html'), 'weekly', '0.95', { en: 'https://studios-pro.com/tools/filament-td-database', fr: 'https://studios-pro.com/fr/tools/base-donnees-td-filaments' });
entries += makeUrlEntry('https://studios-pro.com/fr/tools/base-donnees-td-filaments', fileLastMod('public/fr/tools/base-donnees-td-filaments.html'), 'weekly', '0.9', { en: 'https://studios-pro.com/tools/filament-td-database', fr: 'https://studios-pro.com/fr/tools/base-donnees-td-filaments' });
entries += makeUrlEntry('https://studios-pro.com/blog/', fileLastMod('public/blog/index.html'), 'weekly', '0.9', { en: 'https://studios-pro.com/blog/', fr: 'https://studios-pro.com/fr/blog/' });
entries += makeUrlEntry('https://studios-pro.com/fr/blog/', fileLastMod('public/fr/blog/index.html'), 'weekly', '0.85', { en: 'https://studios-pro.com/blog/', fr: 'https://studios-pro.com/fr/blog/' });
entries += makeUrlEntry('https://studios-pro.com/faq.html', fileLastMod('public/faq.html'), 'monthly', '0.8', { en: 'https://studios-pro.com/faq.html', fr: 'https://studios-pro.com/fr/faq' });
entries += makeUrlEntry('https://studios-pro.com/fr/faq', fileLastMod('public/fr/faq.html'), 'monthly', '0.8', { en: 'https://studios-pro.com/faq.html', fr: 'https://studios-pro.com/fr/faq' });
entries += makeUrlEntry('https://studios-pro.com/privacy.html', fileLastMod('public/privacy.html'), 'yearly', '0.5');
entries += makeUrlEntry('https://studios-pro.com/apps/rules/', fileLastMod('public/apps/rules/index.html'), 'yearly', '0.5');

// Interactive calculators, Showcase, Changelog, Embed & Extensions hubs
entries += makeUrlEntry('https://studios-pro.com/showcase/', fileLastMod('public/showcase/index.html'), 'weekly', '0.95', { en: 'https://studios-pro.com/showcase/', fr: 'https://studios-pro.com/fr/showcase/' });
entries += makeUrlEntry('https://studios-pro.com/fr/showcase/', fileLastMod('public/fr/showcase/index.html'), 'weekly', '0.9', { en: 'https://studios-pro.com/showcase/', fr: 'https://studios-pro.com/fr/showcase/' });
entries += makeUrlEntry('https://studios-pro.com/changelog', fileLastMod('public/changelog.html'), 'weekly', '0.85', { en: 'https://studios-pro.com/changelog', fr: 'https://studios-pro.com/fr/changelog' });
entries += makeUrlEntry('https://studios-pro.com/fr/changelog', fileLastMod('public/fr/changelog.html'), 'weekly', '0.8', { en: 'https://studios-pro.com/changelog', fr: 'https://studios-pro.com/fr/changelog' });
entries += makeUrlEntry('https://studios-pro.com/embed', fileLastMod('public/embed.html'), 'monthly', '0.8', { en: 'https://studios-pro.com/embed', fr: 'https://studios-pro.com/fr/embed' });
entries += makeUrlEntry('https://studios-pro.com/fr/embed', fileLastMod('public/fr/embed.html'), 'monthly', '0.75', { en: 'https://studios-pro.com/embed', fr: 'https://studios-pro.com/fr/embed' });
entries += makeUrlEntry('https://studios-pro.com/extensions', fileLastMod('public/extensions.html'), 'monthly', '0.8', { en: 'https://studios-pro.com/extensions', fr: 'https://studios-pro.com/fr/extensions' });
entries += makeUrlEntry('https://studios-pro.com/fr/extensions', fileLastMod('public/fr/extensions.html'), 'monthly', '0.75', { en: 'https://studios-pro.com/extensions', fr: 'https://studios-pro.com/fr/extensions' });
entries += makeUrlEntry('https://studios-pro.com/tools/bambu-ams-purge-cost-calculator', fileLastMod('public/tools/bambu-ams-purge-cost-calculator.html'), 'weekly', '0.95', { en: 'https://studios-pro.com/tools/bambu-ams-purge-cost-calculator', fr: 'https://studios-pro.com/fr/tools/bambu-ams-purge-cost-calculator' });
entries += makeUrlEntry('https://studios-pro.com/fr/tools/bambu-ams-purge-cost-calculator', fileLastMod('public/fr/tools/bambu-ams-purge-cost-calculator.html'), 'weekly', '0.9', { en: 'https://studios-pro.com/tools/bambu-ams-purge-cost-calculator', fr: 'https://studios-pro.com/fr/tools/bambu-ams-purge-cost-calculator' });
entries += makeUrlEntry('https://studios-pro.com/tools/laser-kerf-cnc-feeds-calculator', fileLastMod('public/tools/laser-kerf-cnc-feeds-calculator.html'), 'monthly', '0.9', { en: 'https://studios-pro.com/tools/laser-kerf-cnc-feeds-calculator', fr: 'https://studios-pro.com/fr/tools/laser-kerf-cnc-feeds-calculator' });
entries += makeUrlEntry('https://studios-pro.com/fr/tools/laser-kerf-cnc-feeds-calculator', fileLastMod('public/fr/tools/laser-kerf-cnc-feeds-calculator.html'), 'monthly', '0.85', { en: 'https://studios-pro.com/tools/laser-kerf-cnc-feeds-calculator', fr: 'https://studios-pro.com/fr/tools/laser-kerf-cnc-feeds-calculator' });
entries += makeUrlEntry('https://studios-pro.com/tools/ring-size-mm-3d-print-converter', fileLastMod('public/tools/ring-size-mm-3d-print-converter.html'), 'monthly', '0.9', { en: 'https://studios-pro.com/tools/ring-size-mm-3d-print-converter', fr: 'https://studios-pro.com/fr/tools/ring-size-mm-3d-print-converter' });
entries += makeUrlEntry('https://studios-pro.com/fr/tools/ring-size-mm-3d-print-converter', fileLastMod('public/fr/tools/ring-size-mm-3d-print-converter.html'), 'monthly', '0.85', { en: 'https://studios-pro.com/tools/ring-size-mm-3d-print-converter', fr: 'https://studios-pro.com/fr/tools/ring-size-mm-3d-print-converter' });

// All active Studio Apps (track folder commit date so JS/CSS studio updates refresh lastmod)
const activeApps = [
  ['avatar-3d-studio', 'weekly', '0.95'],
  ['design-pro-studio', 'weekly', '0.95'],
  ['ar-viewer', 'weekly', '0.95'],
  ['filament-painting-studio', 'weekly', '0.95'],
  ['multicolor-3mf-painter', 'weekly', '0.95'],
  ['qr-wifi-coaster-generator', 'weekly', '0.95'],
  ['polymorph-3d', 'weekly', '0.95'],
  ['new3d4d', 'weekly', '0.9'],
  ['artgen', 'monthly', '0.9'],
  ['vector-cnc', 'monthly', '0.9'],
  ['studio-pro', 'monthly', '0.9'],
  ['scripting-live', 'monthly', '0.85'],
  ['figure-builder', 'monthly', '0.85'],
  ['studio-3d-viewer', 'monthly', '0.85'],
  ['ap3d', 'monthly', '0.8'],
  ['dfx', 'monthly', '0.8'],
  ['depth-maps', 'monthly', '0.8'],
  ['mech-gen-pro', 'monthly', '0.8'],
  ['jewelry-pro', 'monthly', '0.8'],
  ['maker7', 'monthly', '0.8'],
  ['studio-pro-2', 'monthly', '0.8'],
  ['music-composer', 'monthly', '0.75'],
  ['aura-gen', 'monthly', '0.7'],
  ['architect-pro-1', 'monthly', '0.8'],
  ['architect-pro-2', 'monthly', '0.8'],
  ['ia-architecte', 'monthly', '0.75'],
  ['sandbox', 'monthly', '0.75']
];
activeApps.forEach(([slug, freq, prio]) => {
  entries += makeUrlEntry(`https://studios-pro.com/apps/${slug}/`, fileLastMod(`public/apps/${slug}/index.html`, `public/apps/${slug}/`), freq, prio);
});

// Bilingual EN + FR Tools
nicheTools.forEach(page => {
  const alt = { en: `https://studios-pro.com/tools/${page.id}`, fr: `https://studios-pro.com/fr/tools/${page.id}` };
  entries += makeUrlEntry(alt.en, fileLastMod(`public/tools/${page.id}.html`), 'monthly', '0.9', alt);
  entries += makeUrlEntry(alt.fr, fileLastMod(`public/fr/tools/${page.id}.html`), 'monthly', '0.85', alt);
});

// Bilingual EN + FR Comparisons
comparisons.forEach(comp => {
  const alt = { en: `https://studios-pro.com/compare/${comp.id}`, fr: `https://studios-pro.com/fr/compare/${comp.id}` };
  entries += makeUrlEntry(alt.en, fileLastMod(`public/compare/${comp.id}.html`), 'monthly', '0.85', alt);
  entries += makeUrlEntry(alt.fr, fileLastMod(`public/fr/compare/${comp.id}.html`), 'monthly', '0.8', alt);
});

// Blog posts (EN + FR mirror where present)
const blogDir = path.join(__dirname, 'public/blog');
const frBlogDir = path.join(__dirname, 'public/fr/blog');
if (fs.existsSync(blogDir)) {
  const blogFiles = fs.readdirSync(blogDir).filter(f => f.endsWith('.html') && f !== 'index.html').sort();
  blogFiles.forEach(file => {
    const slug = file.replace(/\.html$/i, '');
    const hasFr = fs.existsSync(path.join(frBlogDir, file));
    const alt = hasFr ? { en: `https://studios-pro.com/blog/${slug}`, fr: `https://studios-pro.com/fr/blog/${slug}` } : null;
    entries += makeUrlEntry(`https://studios-pro.com/blog/${slug}`, fileLastMod(`public/blog/${file}`), 'monthly', '0.75', alt);
    if (hasFr) {
      entries += makeUrlEntry(`https://studios-pro.com/fr/blog/${slug}`, fileLastMod(`public/fr/blog/${file}`), 'monthly', '0.7', alt);
    }
  });
}

// Viewers, Converters, AR Viewers, Cards
viewers.forEach(page => {
  entries += makeUrlEntry(`https://studios-pro.com/viewer/${page.id}`, fileLastMod(`public/viewer/${page.id}.html`), 'monthly', '0.8');
});
converters.forEach(page => {
  entries += makeUrlEntry(`https://studios-pro.com/convert/${page.id}`, fileLastMod(`public/convert/${page.id}.html`), 'monthly', '0.8');
});
arViewers.forEach(page => {
  entries += makeUrlEntry(`https://studios-pro.com/ar-viewer/${page.id}`, fileLastMod(`public/ar-viewer/${page.id}.html`), 'monthly', '0.85');
});
cardPages.forEach(page => {
  entries += makeUrlEntry(`https://studios-pro.com/cards/${page.id}`, fileLastMod(`public/cards/${page.id}.html`), 'monthly', '0.85');
});

const newSitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries}</urlset>
`;

writeIfChanged(path.join(__dirname, 'public/sitemap.xml'), newSitemap);
console.log('Regenerated public/sitemap.xml with xhtml:hreflang alternates, hub indexes, TD DB & real lastmod dates');
