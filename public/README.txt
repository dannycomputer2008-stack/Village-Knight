Village Knight — Zone 1: Village (Vertical Slice, Option A Static Asset Bundle)
=============================================================================

Structure
---------
- index.html                  9:16 portrait auto-battler shell (strictly no D-pad/manual buttons)
- modules/
    level_data.js             VK.LevelData  (Zone 1 waves, isometric slots, torch coords)
    balance.js                VK.Balance    (hero/enemy stats, deterministic damage formulas)
    combat.js                 VK.Combat     (pure auto-battle simulation, Y-sort positions, VFX queue)
    skills.js                 VK.Skills     (auto-cast hero skills & Ogre King slam)
    render.js                 VK.Render     (isolated pixel-art renderer, Y-sort, flash, embers, VFX)
    ui.js                     VK.UI         (top HUD + 4 hero portraits/HP/MP + AUTO badge + Web Audio SFX)
    main.js                   Loader & requestAnimationFrame loop
- assets/
    bg_village.png            540x960 (9:16) village backdrop aligned to 40-color palette
    manifest.json             Sprite sizes, bottom-center foot anchors, palette hex list, portrait meta
    palette.png               40-color unified warm-dark medieval palette swatch
    sprites/                  8 quantized transparent PNG sprites (locked bottom-center anchor)
    portraits/                4 temporary 64x64 side-profile head crops (cover.jpg not provided)
- tools/
    slice_and_palette.py      Reproducible CC-based slicer + gray bg remover + palette quantizer

Local Launch
------------
Due to browser fetch() restrictions on file:// URLs, serve this folder over a local HTTP server:

  python3 -m http.server 8080

Then open:
  http://localhost:8080/index.html                (full Wave 1 -> Boss auto-battle)
  http://localhost:8080/index.html?preview=boss   (frozen mid-battle Ogre King Boss showcase)

Regenerating Assets
-------------------
  python3 tools/slice_and_palette.py \
    --heroes path/to/hero_sheet.jpg \
    --mobs path/to/mob_sheet.jpg \
    --bg path/to/bg_village.jpg \
    --out assets --colors 40 --bg-width 540

Note on Hero Portraits
----------------------
cover.jpg was not found in the workspace or attached references, so assets/portraits/
currently holds temporary 64x64 side-profile head crops extracted from the hero sprite sheet.
Replace them with front-facing portraits when cover.jpg or dedicated portrait art is available.
