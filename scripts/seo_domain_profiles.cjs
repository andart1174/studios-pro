/**
 * Domain-Specific Technical Profiles for Studios-Pro Programmatic Pages
 * =====================================================================
 * Eliminates generic boilerplate across /tools/*, /compare/*, /viewer/*, /convert/*
 * by giving each tool family unique workflow steps, printer/laser specs, FAQs,
 * studio deep-links, and dedicated OpenGraph banners.
 */

const PROFILES = {
  avatar: {
    appSlug: 'avatar-3d-studio',
    ogImage: 'https://studios-pro.com/og_avatar_3d_studio.jpg',
    formats: '3MF (Bambu AMS), Binary STL, Full-Color GLB, Standalone HTML, Time-Lapse .WEBM',
    machines: 'Bambu Lab A1 Mini (180³), X1C / P1S / A1 (256³), Prusa MK4, Elegoo & Anycubic Resin',
    presetTipEn: 'Recommended slicing: 0.16mm Optimal (0.12mm adaptive face), 3 walls, 15% gyroid infill, Tree Supports (Build Plate Only). Check layer cross-sections via Z-SLICE before slicing.',
    presetTipFr: 'Paramètres conseillés : hauteur de couche 0,16 mm Optimal (0,12 mm adaptatif visage), 3 parois, 15 % gyroïde, supports arbre sur plateau uniquement. Vérifiez la coupe Z-SLICE.',
    stepsEn: [
      ['Upload Front Portrait Locally', 'Load a smartphone selfie (100% local in Chrome/Safari — zero server uploads) and refine the 478-point green facial oval or run Live Camera AI Sculpting.'],
      ['Customize 24 Models, Grooming & Lighting', 'Select from 24 ultra-real bodies, hairstyles, beards, 8 adjustable accessories, Studio Relighting, 4 AO ink washes, Couple/Family dioramas, Cake Toppers, or Flat-Back Medallions.'],
      ['Inspect Z-SLICE & Export 3MF / Time-Lapse', 'Verify internal printability with the vertical Z-SLICE handle, record a 9:16 Reels or 1:1 Etsy Time-Lapse AMS .WEBM video, or export 0-open-edge 3MF/STL and open directly in WebAR.']
    ],
    stepsFr: [
      ['Importer un Portrait 100 % Local', 'Chargez une photo de face (zéro envoi serveur) et ajustez l’ovale vert 478 points ou lancez la sculpture Caméra / IA en direct.'],
      ['Choisir parmi 24 Modèles, Lavis AO & Éclairage', 'Explorez 24 corps ultra-réalistes, coiffures, barbes, 8 accessoires réglables, ré-éclairage Studio, 4 lavis AO, dioramas Couple/Famille, Cake Toppers ou Médaillons.'],
      ['Coupe Z-SLICE, Time-Lapse .WEBM & Export 3MF', 'Contrôlez chaque couche avec le curseur Z-SLICE, générez une vidéo Time-Lapse AMS 9:16 ou 1:1 et exportez en 3MF/STL étanche (0 arête ouverte) ou WebAR.']
    ],
    faqExtraEn: {
      q: 'What slicer settings and build plates work best for Avatar 3D Studio exports?',
      a: 'All exports default to millimeter scale tested for Bambu A1 Mini (180x180mm) and X1C/P1S/A1 (256x256mm) via the built-in Bed Fit Checker. Slice figurines at 0.12–0.16mm with Tree Supports on build plate; flat-back medallions print face-up in ~22 minutes with zero supports.'
    },
    faqExtraFr: {
      q: 'Quels réglages de tranchage conviennent le mieux aux figurines Avatar 3D Studio ?',
      a: 'Les modèles sont calibrés au millimètre pour Bambu A1 Mini (180 mm) et X1C/P1S/A1 (256 mm). Tranchez les figurines en 0,12–0,16 mm avec supports arbre sur plateau uniquement ; les médaillons à dos plat s’impriment à plat sans aucun support.'
    },
    guideEn: '/blog/avatar-3d-studio',
    guideFr: '/fr/blog/avatar-3d-studio',
    compareEn: '/compare/free-alternative-to-heroforge-meshy-ai',
    compareFr: '/fr/compare/free-alternative-to-heroforge-meshy-ai'
  },

  painter: {
    appSlug: 'multicolor-3mf-painter',
    ogImage: 'https://studios-pro.com/og_multicolor_3mf_painter.jpg',
    formats: 'Multi-Part 3MF (Bambu Studio / OrcaSlicer / Prusa MMU), Binary STL, Full-Color GLB',
    machines: 'Bambu Lab AMS / AMS Lite, Prusa MMU3, Anycubic ACE Pro, Creality CFS',
    presetTipEn: 'For optimal filament economy, use 1-Click AI Anatomical Auto-Paint, check the live Purge Waste Estimator, and enable Prime Tower + Flush into Infill inside Bambu Studio or OrcaSlicer.',
    presetTipFr: 'Pour économiser le filament, utilisez la Peinture IA Anatomique 1-clic, vérifiez l’estimateur de purge en direct et activez la purge dans le remplissage sur Bambu Studio / OrcaSlicer.',
    stepsEn: [
      ['Drop Monochrome STL or 3MF Model', 'Drag any single-color mesh into the WebGL BVH canvas on Windows, Mac, iPad, or phone with instant local geometry indexing.'],
      ['Paint with AI Auto-Color, Smart Fill & Cavities', 'Apply 1-click anatomical region segmentation, angle-threshold flood fill, Z-height color bands, or recessed cavity ink washes across up to 16 AMS slots.'],
      ['Verify Purge Count & Export Native 3MF', 'Check exact filament swap totals in the Purge Waste Estimator and export a multi-part .3MF package ready to slice directly in Bambu Studio or OrcaSlicer.']
    ],
    stepsFr: [
      ['Déposer un Modèle STL ou 3MF Monochrome', 'Glissez votre maillage dans l’espace WebGL BVH rapide sur PC, Mac, iPad ou téléphone sans installation ni envoi cloud.'],
      ['Colorier par IA, Angle Intelligent & Creux AO', 'Appliquez la peinture IA anatomique en 1 clic, le remplissage par angle de surface, les bandes de hauteur ou le pinceau d’ombres jusqu’à 16 bobines.'],
      ['Optimiser la Purge & Exporter en 3MF Natif', 'Consultez le poids estimé de purge et exportez un fichier .3MF multi-pièces immédiatement reconnu par Bambu Studio et OrcaSlicer.']
    ],
    faqExtraEn: {
      q: 'Does the exported 3MF open with mapped filament slots in Bambu Studio and OrcaSlicer?',
      a: 'Yes. Studios-Pro packages sub-meshes and filament metadata cleanly so Bambu Studio, OrcaSlicer, and PrusaSlicer assign each painted zone directly to your AMS or MMU slots.'
    },
    faqExtraFr: {
      q: 'Le fichier 3MF exporté conserve-t-il automatiquement les emplacements d’AMS ?',
      a: 'Oui. Les sous-maillages et couleurs de bobines sont empaquetés au format 3MF multi-objets reconnu nativement par Bambu Studio, OrcaSlicer et PrusaSlicer.'
    },
    guideEn: '/blog/multicolor-3mf-painter',
    guideFr: '/fr/blog/multicolor-3mf-painter',
    compareEn: '/compare/free-alternative-to-bambu-studio-color-painting',
    compareFr: '/fr/compare/free-alternative-to-bambu-studio-color-painting'
  },

  'filament-painting-studio': {
    appSlug: 'filament-painting-studio',
    ogImage: 'https://studios-pro.com/og_filament_painting_studio.jpg',
    formats: 'Auto-Swap 3MF (AMS/M600), High-Res STL, Standalone 3D HTML, 4K Gallery PNG Mockups',
    machines: 'Bambu Lab AMS (Auto-Swap), Single-Extruder FDM Printers via M600 Pause',
    presetTipEn: 'Slice with 0.16mm initial base layer, 0.08mm layer height for all optical blending layers, 100% rectilinear infill, and 0° monotonic top pattern.',
    presetTipFr: 'Tranchez avec première couche 0,16 mm, couches suivantes à 0,08 mm, remplissage rectiligne 100 % et motif monotone pour des dégradés optiques fidèles.',
    stepsEn: [
      ['Upload Photo & Calibrate Your Spools (TD)', 'Load a portrait or landscape and pick from 266+ verified spools, import .hfp files, or measure unknown filament Transmission Distance with the free Smartphone Camera TD Calibrator.'],
      ['Simulate Kubelka-Munk Blending & ΔE2000 Fidelity', 'Toggle the Linear-RGB optical shader, inspect the ΔE2000 heatmap to spot gamut mismatches, or switch to CMYW 4-Spool Color Lithophanes and interlocking dovetail murals.'],
      ['Export Embedded Auto-Swap 3MF & 4K Mockups', 'Download DEFLATE-compressed 3MF containing project_settings.config and automatic AMS/M600 Z-swap heights, plus 4K Etsy/MakerWorld studio mockups.']
    ],
    stepsFr: [
      ['Charger la Photo & Calibrer les Bobines (TD)', 'Choisissez parmi 266+ bobines vérifiées, importez vos profils .hfp ou mesurez le TD de vos bobines avec votre caméra smartphone gratuitement.'],
      ['Simuler en Kubelka-Munk & Carte ΔE2000', 'Vérifiez la fidélité des nuances via la carte ΔE2000, créez des lithophanies couleur CMYW ou découpez de grandes fresques emboîtables à queues d’aronde.'],
      ['Exporter le 3MF Auto-Swap & Mockups 4K', 'Téléchargez le .3MF compressé avec changements AMS/M600 automatiques à la bonne hauteur Z, plus des rendus 4K prêts pour Etsy ou MakerWorld.']
    ],
    faqExtraEn: {
      q: 'Can I print these paintings on a single-color printer without an AMS?',
      a: 'Yes! Exported 3MF files embed standard M600 filament-change height commands alongside exact millimeter/layer instructions so any Creality, Prusa, or Elegoo printer can swap spools manually.'
    },
    faqExtraFr: {
      q: 'Puis-je imprimer sans Bambu AMS sur une imprimante mono-buse classique ?',
      a: 'Oui ! Le fichier génère aussi les hauteurs de pause M600 exactes au millimètre pour changer manuellement vos bobines sur Prusa, Creality ou Anycubic.'
    },
    guideEn: '/blog/filament-painting-studio',
    guideFr: '/fr/blog/filament-painting-studio',
    compareEn: '/compare/free-alternative-to-hueforge',
    compareFr: '/fr/compare/free-alternative-to-hueforge'
  },

  coaster: {
    appSlug: 'qr-wifi-coaster-generator',
    ogImage: 'https://studios-pro.com/og_3d_qr_coaster.jpg',
    formats: 'Multi-Color 3MF, Dual-STL, Vector DXF & SVG, Ready-to-Print Caddy STL',
    machines: 'Bambu Lab AMS / OrcaSlicer, Single-Extruder FDM (Color-Swap), Diode & CO2 Lasers',
    presetTipEn: 'Print Face-Down Flush PEI mode on textured gold PEI plates at 0.20mm layer height with Arachne wall generator for razor-sharp scannable QR corners.',
    presetTipFr: 'Imprimez en mode Face-Down Flush sur plateau PEI texturé en 0,20 mm avec générateur de parois Arachne pour un scan smartphone instantané.',
    stepsEn: [
      ['Configure Verified Wi-Fi, Menu or Payment Payload', 'Select from 14 presets (Wi-Fi WPA2/WPA3, Airbnb 2-in-1, SEPA, Menu, Review, vCard) validated in real time by the built-in jsQR optical scanner.'],
      ['Select 10 Shapes, PEI Flush & Magnet/NFC Cavities', 'Pick round, square, hex, or table-tent profiles, add Quiet-Zone ISO white contrast backing, sealed NFC/magnet pockets, or matching coaster caddy racks.'],
      ['Export Batch CSV Plates, 3MF, Dual-STL or DXF', 'Pack multi-table QR sets onto 256×256mm build plates from CSV spreadsheets and download multi-color 3MF, Dual-STL, or laser-ready vector DXF/SVG.']
    ],
    stepsFr: [
      ['Encoder Wi-Fi, Menu ou Lien Vérifié par jsQR', 'Choisissez parmi 14 modèles (Wi-Fi, Airbnb 2-en-1, SEPA, Menu, Avis, vCard) validés optiquement en direct par le décodeur jsQR intégré.'],
      ['10 Formes, Mode PEI Affleurant & Logements NFC', 'Sélectionnez rond, carré, hexagone ou chevalet avec plaque de contraste Quiet-Zone ISO, cavités NFC/aimant et range-verres assortis.'],
      ['Exporter Lots CSV, 3MF, Double STL ou DXF Laser', 'Générez des planches par lot CSV pour restaurants/hôtels sur plateau 256×256 mm en 3MF AMS, Double STL ou vecteurs DXF/SVG pour gravure laser.']
    ],
    faqExtraEn: {
      q: 'Why does the built-in jsQR optical scanner test my coaster before export?',
      a: 'It scans the actual rendered top surface of your 3D coaster to confirm Quiet Zone contrast and module crispness, preventing wasted filament on unreadable QR prints.'
    },
    faqExtraFr: {
      q: 'À quoi sert la vérification optique jsQR intégrée avant l’export ?',
      a: 'Elle lit réellement le motif QR généré en 3D pour garantir un contraste Quiet-Zone conforme et un scan fiable par tous les smartphones dès la première impression.'
    },
    guideEn: '/blog/qr-wifi-coaster-generator',
    guideFr: '/fr/blog/qr-wifi-coaster-generator'
  },

  desp: {
    appSlug: 'design-pro-studio',
    ogImage: 'https://studios-pro.com/og_design_pro_studio.jpg',
    formats: 'Full-Color 3D GLB, Binary STL, 2D Vector SVG, High-Res PNG/PDF, 1:1 Mobile WebAR',
    machines: 'Architecture Presentation, Client Home Staging, 1:1 WebXR AR, 3D Maquette Printers',
    presetTipEn: 'Switch seamlessly between Split-Screen 2D/3D, 2D CAD Blueprint, Night/Day Sun Simulation, and 1st-Person Walkthrough before exporting BOM area quotes or GLB.',
    presetTipFr: 'Basculez entre Écran Scindé 2D/3D, Plan CAO 2D, Simulation Soleil Jour/Nuit et Visite 1ère Personne avant d’exporter le devis m² ou la maquette GLB.',
    stepsEn: [
      ['Draft Precision 2D Rooms with Smart Snapping', 'Plot living rooms, kitchens, bedrooms, or L-shaped studios in cm/m or in/ft with magnetic wall alignment and ergonomic clearance rings.'],
      ['Furnish Split-Screen 3D PBR & Auto-Arrange', 'Insert smart hinged doors, glass windows, sofas, tables, lighting fixtures, wall cladding, and test Day/Night sun angles with collision-free furniture placement.'],
      ['Calculate m² BOM & Export GLB / STL / WebAR', 'Read exact surface area, perimeter, and Bill of Materials quotes live, then export vector blueprints (SVG/PDF), 3D models (GLB/STL), or inspect in 1:1 room WebAR.']
    ],
    stepsFr: [
      ['Tracer les Pièces 2D avec Magnétisme Intelligent', 'Dessinez salons, cuisines, chambres ou studios en L (cm/m ou in/ft) avec accrochage magnétique, cotes automatiques et cercles d’ergonomie.'],
      ['Aménager en 3D PBR Scindée & Soleil Temps Réel', 'Placez portes battantes, fenêtres vitrées, canapés, luminaires, revêtements muraux et testez l’éclairage jour/nuit sans collisions de meubles.'],
      ['Devis m² Automatique, Export GLB/STL & WebAR 1:1', 'Obtenez surface exacte, périmètre et quantitatif matériaux, puis exportez plans SVG/PDF, scènes 3D GLB/STL ou projetez à taille réelle en WebAR mobile.']
    ],
    faqExtraEn: {
      q: 'What is new in Design Pro Studio v4 compared to classic 2D floor plan tools?',
      a: 'Design Pro v4 pairs a magnetic 2D CAD canvas directly beside a real-time 3D PBR architectural renderer with smart wall-cutout openings, day/night lighting, BOM quoting, and 1:1 room WebAR in one tab.'
    },
    faqExtraFr: {
      q: 'Quelles sont les nouveautés de Design Pro Studio v4 par rapport à un outil 2D classique ?',
      a: 'Design Pro v4 réunit plan CAO 2D magnétique et rendu architectural 3D PBR en écran scindé temps réel avec ouvertures murales automatiques, lumière jour/nuit, devis m² et WebAR 1:1.'
    },
    guideEn: '/blog/design-pro-studio',
    guideFr: '/fr/blog/design-pro-studio',
    compareEn: '/compare/free-alternative-to-planner-5d-sweet-home-3d',
    compareFr: '/fr/compare/free-alternative-to-planner-5d-sweet-home-3d'
  },

  arp1: {
    appSlug: 'architect-pro-1',
    ogImage: 'https://studios-pro.com/og_design_pro_studio.jpg',
    formats: 'GLB, Binary STL (1:50 Scale Maquette), Vector DXF & SVG, PDF & WebM Tour',
    machines: 'Architectural Scale Model 3D Printers, Laser Wood Cutters, Browser Walkthroughs',
    presetTipEn: 'Use Auto-Room m² detection and 1:50 Dollhouse Cutaway mode to export watertight architectural scale models straight to your 3D printer.',
    presetTipFr: 'Activez la détection automatique des pièces m² et le mode Coupe Dollhouse 1:50 pour imprimer directement la maquette architecturale en 3D.',
    stepsEn: [
      ['Plot Exterior Perimeter & Auto-Room Partitions', 'Use magnetic CAD wall snapping or AI Layout Generator v2 to generate living areas, kitchens, baths, and multi-floor stairs.'],
      ['Inspect Photorealistic 3D & Dollhouse Cutaways', 'Toggle furniture/kitchen/bath kits, measure square meters live, and verify daylight orientation across interior elevations.'],
      ['Export Blueprint DXF/SVG, Maquette STL or WebAR', 'Download CAD drawings for contractors, scale-model STL meshes for 3D printing, or 1:50 AR Maquette previews for phones.']
    ],
    stepsFr: [
      ['Tracer les Murs & Partitions m² Automatiques', 'Utilisez le magnétisme CAO ou le Générateur de Plans IA v2 pour tracer salon, cuisine, bains et escaliers sur grille précise.'],
      ['Inspecter en 3D Photoréaliste & Coupe Maquette', 'Ajoutez équipements 3D, contrôlez les surfaces m² en direct et simulez l’ensoleillement de chaque pièce.'],
      ['Exporter Plans DXF/SVG, STL 1:50 ou WebAR', 'Téléchargez plans vectoriels pour chantier, maquettes STL pour imprimante 3D ou aperçus WebAR Maquette 1:50 sur mobile.']
    ],
    guideEn: '/blog/architect-pro-1',
    guideFr: '/fr/blog/architect-pro-1',
    compareEn: '/compare/free-alternative-to-planner-5d-sweet-home-3d',
    compareFr: '/fr/compare/free-alternative-to-planner-5d-sweet-home-3d'
  },

  dfx: {
    appSlug: 'dfx',
    ogImage: 'https://studios-pro.com/og_vector_cnc.jpg',
    formats: 'AutoCAD DXF, Clean Vector SVG, GRBL/Marlin G-Code, Extruded 3D STL, Offline HTML',
    machines: 'AutoCAD / QCAD Workflows, LightBurn Laser Cutters (CO2 / Diode), CNC Routers',
    presetTipEn: 'Run CAD Doctor OVERKILL to remove duplicate overlapping lines and heal open contours before applying laser kerf offsets or G-Code toolpaths.',
    presetTipFr: 'Lancez l’outil CAD Doctor OVERKILL pour supprimer les traits doublons et fermer les contours ouverts avant d’appliquer la compensation kerf laser.',
    stepsEn: [
      ['Load AutoCAD DXF Blueprints or Trace Photos', 'Open complex multi-layer DXF files on Mac, Windows, or Chromebook with zero AutoCAD license, or vectorize raster logos via single-line centerline tracing.'],
      ['Toggle Layers, Heal Contours & Compensate Kerf', 'Isolate cut vs engrave layers, merge duplicate segments with OVERKILL, verify millimeter dimensions, and set exact beam kerf width.'],
      ['Export Clean DXF, SVG, 3D Extruded STL or G-Code', 'Download production vector files for LightBurn & Illustrator, 3D-extruded STL reliefs, or ready-to-run GRBL G-Code.']
    ],
    stepsFr: [
      ['Ouvrir un Plan DXF AutoCAD ou Vectoriser une Photo', 'Chargez des plans DXF multi-calques sur Mac, Windows ou Chromebook sans licence AutoCAD, ou tracez un logo en ligne médiane laser.'],
      ['Gérer Calques, Réparer Contours & Régler le Kerf', 'Filtrez calques de découpe/gravure, supprimez les doublons via OVERKILL, contrôlez les cotes en mm et ajustez le retrait kerf.'],
      ['Exporter DXF, SVG, STL Extrudé ou G-Code GRBL', 'Téléchargez des vecteurs propres pour LightBurn, des reliefs STL extrudés ou du G-Code GRBL prêt à graver.']
    ],
    faqExtraEn: {
      q: 'Why does CAD Doctor OVERKILL improve laser cutting and CNC speed?',
      a: 'Duplicate stacked vectors force laser heads to cut the same line twice, charring wood edges and doubling job time. OVERKILL deduplicates geometry cleanly before export.'
    },
    faqExtraFr: {
      q: 'Pourquoi la fonction OVERKILL améliore-t-elle la découpe laser ?',
      a: 'Les vecteurs superposés font repasser le faisceau laser deux fois sur le même trait, ce qui brûle le bois et double le temps d’usinage. OVERKILL nettoie ces doublons en un clic.'
    },
    guideEn: '/blog/dfx-studio',
    guideFr: '/fr/blog/dfx-studio',
    compareEn: '/compare/free-alternative-to-autocad-qcad-dxf-online',
    compareFr: '/fr/compare/free-alternative-to-autocad-qcad-dxf-online'
  },

  vcnc: {
    appSlug: 'vector-cnc',
    ogImage: 'https://studios-pro.com/og_vector_cnc.jpg',
    formats: 'GRBL / Marlin / Mach3 G-Code (.nc/.gcode), Laser SVG & DXF, 3D Carving STL & Video',
    machines: 'xTool, Ortur, Sculpfun, Omtech CO2 Lasers, Shapeoko, Genmitsu & CNC 3018 Routers',
    presetTipEn: 'Verify step-down depth per pass and S-Max laser power (`M3/M4` dynamic mode) inside the 3D Toolpath Simulator before sending `.nc` files to your controller.',
    presetTipFr: 'Vérifiez la profondeur de passe Z et le mode puissance laser dynamique M4 dans le simulateur 3D avant d’envoyer le G-Code sur votre machine.',
    stepsEn: [
      ['Import Raster Artwork, SVG or CAD DXF', 'Load PNG/JPG graphics, brand logos, or multi-layer DXF/SVG blueprints directly inside the browser CAM engine.'],
      ['Configure Endmill Diameter, Passes & Kerf', 'Set cutting depth, stepover, plunge feedrate, laser S-value curve, and simulate real 3D material removal passes in WebGL.'],
      ['Export Verified G-Code, LightBurn SVG or 3D STL', 'Download clean GRBL/Mach3 G-Code, calibrated laser vectors, or a 3D machining time-lapse preview.']
    ],
    stepsFr: [
      ['Importer Image, SVG ou Plan DXF CAO', 'Chargez images PNG/JPG, logos ou fichiers vectoriels DXF/SVG directement dans le moteur FAO du navigateur.'],
      ['Configurer Fraise, Passes Z & Retrait Kerf', 'Définissez diamètre d’outil, profondeur par passe, vitesses d’avance, courbe de puissance laser S et simulez l’usinage en 3D.'],
      ['Exporter G-Code GRBL/Mach3, SVG ou STL 3D', 'Téléchargez votre parcours G-Code vérifié, vos vecteurs LightBurn calibrés ou la vidéo de simulation d’usinage.']
    ],
    guideEn: '/blog/vector-cnc',
    guideFr: '/fr/blog/vector-cnc',
    compareEn: '/compare/lightburn-free-dxf-alternative',
    compareFr: '/fr/compare/lightburn-free-dxf-alternative'
  },

  mechgen: {
    appSlug: 'mech-gen-pro',
    ogImage: 'https://studios-pro.com/og_banner.jpg',
    formats: 'Watertight STL, OBJ, GLB, 1:1 mm Vector DXF & SVG',
    machines: 'FDM Engineering Filaments (PETG / ASA / PA-CF), Laser Acrylic Cutters, CNC Mills',
    presetTipEn: 'Set involute tooth backlash clearance to `0.15–0.22 mm` for FDM `0.4 mm` nozzles or `0.05 mm` for SLA resin so meshing gears spin freely off the build plate.',
    presetTipFr: 'Réglez le jeu entre dents (backlash) à `0,15–0,22 mm` en FDM (buse 0,4 mm) ou `0,05 mm` en résine SLA pour un engrènement fluide dès la sortie du plateau.',
    stepsEn: [
      ['Choose From 28+ ISO/DIN Parametric Mechanisms', 'Select involute spur/helical/herringbone gears, planetary carriers, bevel gears, ISO 68-1 bolts/nuts, 608 bearings, GT2 pulleys, or 2020 V-slot rails.'],
      ['Calibrate Module, Teeth, Bore & Backlash', 'Test kinematic meshing animation in real time, toggle cutaway cross-sections, and inspect exact 1:1 millimeter pitch diameters.'],
      ['Export Watertight 3D STL / GLB or Laser DXF', 'Print functional gears in PETG/Nylon/PLA or cut precision mechanical plates directly on diode/CO2 lasers from scaled DXF/SVG.']
    ],
    stepsFr: [
      ['Choisir Parmi 28+ Pièces ISO/DIN Paramétriques', 'Sélectionnez engrenages droits/hélicoïdaux/chevrons, trains planétaires, pignons coniques, vis ISO 68-1, roulements 608, poulies GT2 ou profilés 2020.'],
      ['Régler Module, Dents, Alésage & Jeu Mécanique', 'Testez l’animation cinématique d’engrènement, activez la coupe transversale et vérifiez les diamètres primitifs à l’échelle 1:1 mm.'],
      ['Exporter en STL Étanche, GLB ou DXF Laser', 'Imprimez vos engrenages fonctionnels en PETG/Nylon ou découpez vos mécanismes au laser à partir des profils DXF/SVG exacts.']
    ],
    guideEn: '/blog/mech-gen-pro',
    guideFr: '/fr/blog/mech-gen-pro'
  },

  polymorph: {
    appSlug: 'polymorph-3d',
    ogImage: 'https://studios-pro.com/og_polymorph_3d.jpg',
    formats: 'STL, OBJ, GLB, PLY, DXF, Printable Pepakura 2D PDF/SVG Nets',
    machines: 'FDM & Resin 3D Printers, Craft Plotters (Cricut / Silhouette) for Pepakura, WebAR',
    presetTipEn: 'For Da Vinci Cryptex puzzle boxes and print-in-place Flexi models, maintain `0.20mm` layer height, `0.30–0.40mm` tolerance clearance, and zero horizontal expansion.',
    presetTipFr: 'Pour les boîtes Cryptex et modèles Flexi articulés en une passe, imprimez en couches `0,20 mm` avec un jeu de `0,30–0,40 mm` et 0 expansion horizontale.',
    stepsEn: [
      ['Convert Formats or Launch Procedural CAD Engine', 'Drop STL/OBJ/GLB/PLY/DXF files to convert cleanly, or spawn Tourbillon watch movements, Cryptex dials, Sugihara illusions, RPG tiles, or Voronoi lamps.'],
      ['Customize Parametric Geometry & Tolerances', 'Configure 5-letter Cryptex secret words, escapement wheels, flexi hinge clearances, or 2x2/3x3 interlocking topographic terrain tiles with magnet holes.'],
      ['Export Watertight STL, Papercraft PDF/SVG or AR', 'Download print-ready STL meshes, numbered Pepakura fold nets with glue tabs, or preview directly in WebAR at millimeter scale.']
    ],
    stepsFr: [
      ['Convertir ou Lancer un Moteur Procédural 3D', 'Importez STL/OBJ/GLB/PLY/DXF ou générez mouvements horlogers à tourbillon, boîtes Cryptex, illusions d’optique, tuiles JDR et lampes Voronoi.'],
      ['Personnaliser Géométrie & Tolérances d’Impression', 'Configurez votre code secret Cryptex à 5 lettres, jeu des charnières Flexi ou tuiles topographiques emboîtables à aimants.'],
      ['Exporter STL, Patrons Pepakura PDF/SVG ou WebAR', 'Téléchargez les maillages STL prêts à trancher, patrons papier numérotés à plier ou projetez instantanément en WebAR.']
    ],
    guideEn: '/blog/polymorph-3d',
    guideFr: '/fr/blog/polymorph-3d'
  },

  n3d: {
    appSlug: 'new3d4d',
    ogImage: 'https://studios-pro.com/og_new3d4d.jpg',
    formats: 'Watertight Binary STL, Full-Color OBJ, 3MF, Animated 4D GLB, 60 FPS Video',
    machines: '3D Printers (FDM/SLA), CNC Wood Carving Routers, Social Media Holograms',
    presetTipEn: 'Enable Multi-Scale Anti-Spike Slope Clamping for smartphone photos with hair/fabric textures so CNC bit paths and FDM nozzles produce smooth gallery bas-reliefs.',
    presetTipFr: 'Activez le lissage multi-échelle anti-pics sur les portraits photo afin d’obtenir des bas-reliefs doux sans artefacts pour l’impression 3D et le fraisage CNC bois.',
    stepsEn: [
      ['Upload Any Portrait, Pet Photo, Crest, or Logo', 'Process photos 100% locally in WebGL — multi-scale Gaussian smoothing strips camera grain while preserving sharp cheekbones and lettering.'],
      ['Sculpt Coin Bevels, Domes or 4D Motion Modes', 'Switch between bas-relief plaques, circular coins/medals, backlit lithophanes, or 5 live 60 FPS 4D holographic animation presets with RGB vertex color baking.'],
      ['Export Binary STL, Color 3MF, 4D GLB or MP4/WebM', 'Print tactile photo sculptures, carve CNC hardwood medallions, or download animated 4D GLB & video loops ready for sharing.']
    ],
    stepsFr: [
      ['Importer Photo, Animal, Blason ou Logo', 'Traitement GPU 100 % local : la décomposition gaussienne supprime le bruit photo tout en conservant le relief net du visage et des textes.'],
      ['Sculpter Médailles, Lithophanies ou Mouvements 4D', 'Passez entre plaque bas-relief, médaille biseautée, lithophanie ou 5 animations holographiques 4D 60 FPS avec couleurs RVB par sommet.'],
      ['Exporter STL Étanche, 3MF, GLB 4D ou Vidéo 60 FPS', 'Imprimez vos souvenirs en 3D, gravez sur bois à la CNC ou publiez vos animations GLB 4D et vidéos HD.']
    ],
    guideEn: '/blog/new-3d-4d',
    guideFr: '/fr/blog/new-3d-4d',
    compareEn: '/compare/free-photo-to-3d-relief-sculptok-itslitho-alternative',
    compareFr: '/fr/compare/free-photo-to-3d-relief-sculptok-itslitho-alternative'
  },

  jwly: {
    appSlug: 'jewelry-pro',
    ogImage: 'https://studios-pro.com/og_jewelry_maker_pro.jpg',
    formats: 'Castable High-Res Watertight STL, OBJ, 1:1 WebAR & Studio PNG',
    machines: 'MSLA / SLA Castable Wax Resin 3D Printers (0.025–0.050mm layers), Lost-Wax Casting',
    presetTipEn: 'Inspect minimum shank thickness (`>= 1.3 mm`) using the built-in X-Ray Thickness Heatmap and apply casting resin shrinkage compensation (`~1.2%`) before slicing.',
    presetTipFr: 'Contrôlez l’épaisseur minimale (`>= 1,3 mm`) avec la vue X-Ray intégrée et compensez le retrait de la résine calcinable avant le tranchage SLA.',
    stepsEn: [
      ['Pick US / EU / UK Ring Size & Band Profile', 'Choose comfort-fit bands, signet rings, bridal cathedral mounts, bracelets, or medallions with exact internal millimeter sizing.'],
      ['Set GIA Gemstones, Prongs & Hand Try-On', 'Configure faceted diamond/emerald/ruby cuts, cathedral bezel prongs, inside text engraving, ASET light scope, and X-Ray thickness check.'],
      ['Export Watertight Castable STL or Inspect in AR', 'Verify realistic proportions via live Finger Try-On & 1:1 WebAR before exporting manifold STL geometry for lost-wax casting.']
    ],
    stepsFr: [
      ['Choisir Taille de Bague US / EU / UK & Profil', 'Concevez alliances confort, chevalières, montures cathédrale, bracelets ou médaillons à la cote millimétrique exacte.'],
      ['Régler Pierres GIA, Griffes & Contrôle X-Ray', 'Paramétrez taille de gemme, sertis, gravure intérieure, scope lumineux ASET et vérification d’épaisseur X-Ray avant fonte.'],
      ['Exporter en STL Calcinable ou Essayer en WebAR', 'Visualisez sur main en direct ou en WebAR 1:1 puis exportez un fichier STL étanche prêt pour imprimante résine calcinable.']
    ],
    guideEn: '/blog/jewelry-maker-pro',
    guideFr: '/fr/blog/jewelry-maker-pro'
  },

  s3dviewer: {
    appSlug: 'studio-3d-viewer',
    ogImage: 'https://studios-pro.com/og_banner.jpg',
    formats: 'Reads STL, OBJ, GLB, GLTF, PLY, 3MF · Exports Standalone Interactive HTML, STL, OBJ',
    machines: 'Instant Client-Side Inspection for Any 3D Printer, Game Engine, or CAD Workflow',
    presetTipEn: 'Use Point-to-Point mm Measurement and X/Y/Z Axis Cross-Section Clipping to verify bolt hole clearances and wall thickness without opening Blender.',
    presetTipFr: 'Utilisez la mesure point à point en mm et les plans de coupe X/Y/Z pour contrôler jeux mécaniques et épaisseurs de parois sans ouvrir Blender.',
    stepsEn: [
      ['Drag & Drop Any 3D File Locally', 'Open binary/ASCII STL, OBJ+MTL, GLB, GLTF, PLY, or 3MF instantly on Windows, Mac, iPad, or Chromebook with zero server uploads.'],
      ['Measure Millimeters & Slice Cross-Sections', 'Inspect exact bounding box dimensions, triangle counts, surface normals, and dynamic X/Y/Z clipping planes.'],
      ['Export Standalone HTML, Converted OBJ/STL or AR', 'Package a self-contained offline 3D viewer `.html` file for clients, convert meshes cleanly, or transfer to phone WebAR.']
    ],
    stepsFr: [
      ['Glisser-Déposer Tout Fichier 3D Localement', 'Ouvrez STL, OBJ+MTL, GLB, GLTF, PLY ou 3MF en un instant sur PC, Mac, iPad ou Chromebook sans envoi serveur.'],
      ['Mesurer en Millimètres & Couper en Section', 'Contrôlez cotes d’encombrement, nombre de triangles, normales et plans de coupe interactifs selon les axes X/Y/Z.'],
      ['Exporter en HTML Autonome, STL/OBJ ou WebAR', 'Partagez une visionneuse HTML autonome hors ligne avec vos clients, convertissez vos maillages ou projetez sur mobile en WebAR.']
    ],
    guideEn: '/blog/studio-3d-viewer',
    guideFr: '/fr/blog/studio-3d-viewer',
    compareEn: '/compare/free-alternative-to-meshmixer',
    compareFr: '/fr/compare/free-alternative-to-meshmixer'
  },

  arviewer: {
    appSlug: 'ar-viewer',
    ogImage: 'https://studios-pro.com/og_ar_viewer.jpg',
    formats: 'Inputs STL, OBJ, GLB, GLTF · Outputs Native Android SceneViewer, iOS QuickLook & WebXR',
    machines: 'iPhone / iPad (iOS Safari QuickLook) & Android Phones (Chrome SceneViewer / WebXR)',
    presetTipEn: 'Models keep exact physical scale (1 meter = 1000 mm in AR space) so furniture, figurines, and hardware parts appear at true 1:1 size on your desk or floor.',
    presetTipFr: 'Les modèles conservent leur échelle physique réelle 1:1 afin de vérifier l’encombrement exact sur bureau, mur ou sol avant fabrication.',
    stepsEn: [
      ['Load STL, OBJ or GLB (Zero App Download)', 'Upload any local 3D model or launch AR directly from any Studios-Pro workshop — raw STL/OBJ converts to binary GLB client-side via Web Worker.'],
      ['Pick Placement (Floor / Wall) & Studio Lighting', 'Adjust scale lock, material color, and surface orientation (tabletop floor placement vs framed wall relief art).'],
      ['Scan Mobile QR Code to View in Your Room', 'Point your iPhone or Android camera at the QR code to launch native QuickLook or SceneViewer at true 1:1 physical dimensions.']
    ],
    stepsFr: [
      ['Charger un Modèle STL, OBJ ou GLB Localement', 'Importez un fichier ou ouvrez depuis n’importe quel studio — STL et OBJ sont convertis localement en GLB binaire via Web Worker.'],
      ['Choisir Placement Sol / Mur & Couleur', 'Réglez l’orientation (objet posé au sol/table ou tableau mural), le matériau et l’éclairage avant projection mobile.'],
      ['Scanner le QR Code pour Voir dans Votre Pièce', 'Scannez simplement le QR code avec iPhone ou Android pour lancer QuickLook / SceneViewer à la taille physique réelle 1:1 sans application.']
    ],
    guideEn: '/blog/ar-viewer',
    guideFr: '/fr/blog/ar-viewer',
    compareEn: '/compare/sketchfab-free-alternative-ar-viewer',
    compareFr: '/fr/compare/sketchfab-free-alternative-ar-viewer'
  }
};

// Alias mappings for varied ref keys across tools/compare
PROFILES.arp2 = { ...PROFILES.arp1, appSlug: 'architect-pro-2', guideEn: '/blog/architect-pro-2', guideFr: '/fr/blog/architect-pro-2' };
PROFILES['depth-maps'] = { ...PROFILES.n3d, appSlug: 'depth-maps', ogImage: 'https://studios-pro.com/og_new3d4d.jpg', guideEn: '/blog/depth-maps', guideFr: '/fr/blog/depth-maps' };
PROFILES.depthmaps = PROFILES['depth-maps'];
PROFILES.depth = PROFILES['depth-maps'];
PROFILES['mech-gen-pro'] = PROFILES.mechgen;
PROFILES['jewelry-pro'] = PROFILES.jwly;
PROFILES.mkr7 = {
  ...PROFILES.vcnc,
  appSlug: 'maker7',
  ogImage: 'https://studios-pro.com/og_banner.jpg',
  formats: 'Kerf-Compensated DXF, Laser SVG, Watertight STL (Gears, Mazes, Lithophanes, Voronoi)',
  guideEn: '/blog/maker-studio-7',
  guideFr: '/fr/blog/maker-studio-7'
};
PROFILES.maker7 = PROFILES.mkr7;
PROFILES.artgen = {
  ...PROFILES.vcnc,
  appSlug: 'artgen',
  ogImage: 'https://studios-pro.com/og_banner.jpg',
  formats: 'SVG Vector Paths, Layered DXF, Transparent PNG, Watertight 3D Relief STL/OBJ/GLB',
  guideEn: '/blog/artgen',
  guideFr: '/fr/blog/artgen'
};
PROFILES.spro = {
  ...PROFILES.n3d,
  appSlug: 'studio-pro',
  ogImage: 'https://studios-pro.com/og_banner.jpg',
  formats: 'Watertight STL, OBJ, GLB, Standalone Interactive HTML, Video MP4/WebM & 1:1 WebAR',
  guideEn: '/blog/studio-pro',
  guideFr: '/fr/blog/studio-pro'
};
PROFILES.spro2 = { ...PROFILES.spro, appSlug: 'studio-pro-2', guideEn: '/blog/studio-pro-2', guideFr: '/fr/blog/studio-pro-2' };
PROFILES.scripting = {
  ...PROFILES.mechgen,
  appSlug: 'scripting-live',
  ogImage: 'https://studios-pro.com/og_banner.jpg',
  formats: 'Parametric JavaScript CAD Source, CSG STL, OBJ, Binary GLB, 1:1 WebAR & PNG',
  guideEn: '/blog/scripting-studio',
  guideFr: '/fr/blog/scripting-studio'
};
PROFILES.figb = {
  ...PROFILES.spro,
  appSlug: 'figure-builder',
  ogImage: 'https://studios-pro.com/og_banner.jpg',
  formats: '4D Polytope Slices to STL, OBJ, GLB, 60 FPS Video, Standalone HTML & AR',
  guideEn: '/blog/figure-builder',
  guideFr: '/fr/blog/figure-builder'
};
PROFILES.musc = {
  appSlug: 'music-composer',
  ogImage: 'https://studios-pro.com/og_banner.jpg',
  formats: 'Uncompressed Studio WAV Audio, Synchronized 3D Visualizer Video (.WEBM/.MP4)',
  machines: 'Web Audio API Zero-Latency Synth, Chrome/Edge/Safari/Firefox Desktop & Mobile',
  presetTipEn: 'Layer quantized loop tracks in the step sequencer and pick your 3D audio-reactive geometry shader before capturing synchronized video & lossless WAV audio.',
  presetTipFr: 'Superposez vos boucles quantifiées dans le séquenceur et choisissez un shader géométrique 3D réactif avant d’exporter en WAV studio ou vidéo.',
  stepsEn: [
    ['Play Polyphonic Synth & Step Sequencer', 'Trigger chords via keyboard or on-screen piano and build BPM-locked drum/bass loops directly in the browser.'],
    ['Drive Real-Time 3D/4D Audio-Reactive Visuals', 'Watch live frequency bands animate 3D particles, rings, and neon tunnels synced tightly to every beat.'],
    ['Export Studio WAV Audio or Music Video', 'Download lossless WAV audio tracks or record synchronized 3D visualizer videos ready for YouTube, TikTok, and Shorts.']
  ],
  stepsFr: [
    ['Jouer au Synthétiseur & Séquenceur de Boucles', 'Jouez vos accords au clavier et composez des boucles batterie/basse synchronisées au BPM dans le navigateur.'],
    ['Animer les Visualiseurs 3D/4D Audio-Réactifs', 'Chaque basse et mélodie pilote en direct particules, shaders et géométries 3D lumineuses.'],
    ['Exporter en Audio WAV Studio ou Vidéo Musicale', 'Téléchargez vos pistes audio WAV ou capturez une vidéo musicale synchronisée prête pour vos réseaux.']
  ],
  guideEn: '/blog/music-composer',
  guideFr: '/fr/blog/music-composer'
};
PROFILES.ap3d = { ...PROFILES.spro, appSlug: 'ap3d', guideEn: '/blog/3d-studio', guideFr: '/fr/blog/3d-studio' };

function getDomainProfile(ref) {
  return PROFILES[String(ref || '').toLowerCase()] || PROFILES.s3dviewer;
}

module.exports = { getDomainProfile, PROFILES };
