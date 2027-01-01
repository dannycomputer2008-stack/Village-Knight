/* Forest — Self-contained level definition (v4.17) */
window.VK = window.VK || {};

VK.Levels.register("forest", {
  version: "v4.17",
  zoneId: 2,
  nameKey: "zone_forest",
  canvasW: 540,
  canvasH: 960,
  worldW: 2240,
  maxCameraX: 1700,
  backgroundKey: "bg_forest_wide",
  backgroundFile: "assets/bg_forest_wide.png",
  marchSpeed: 165,

  // Flat dirt road band matching bg_forest_wide.png (2240x960)
  roadYBounds: {
    topCurb: 724,
    bottomCurb: 868,
    minY: 742,
    maxY: 830
  },

  cameraStops: [180, 620, 1100, 1660],

  // Forest kill threshold & concurrent mob cap (exact v3.0)
  killNeed: 15,
  bossCounterUpgrade: "p_dispel",
  maxConcurrent: 2,

  // Knight + Aria start together in Forest; Sylva joins after rescue from the cocoon
  partyStart: ["knight", "aria"],
  heroOrder: ["knight", "aria"],
  heroSlots: {
    knight: { x: 178, y: 774, slotIndex: 0 },
    aria:   { x: 96,  y: 792, slotIndex: 1 },
    sylva:  { x: 136, y: 748, slotIndex: 2 }
  },
  enemySlots: [
    { x: 326, y: 752 },
    { x: 368, y: 808 },
    { x: 422, y: 768 },
    { x: 416, y: 816 }
  ],
  bossSlot: { x: 356, y: 776 },

  // v4.20: Sylva hangs in a spider-silk cocoon mid-air behind the Spider Queen
  // (fixed world X, normal size; cageWorldX/cageGroundY kept as anchor fields)
  rescueStyle: "cocoon",
  cagePropKey: "prop_cage_sylva",
  cageWorldX: 2126,
  cageGroundY: 760,
  rescueHeroId: "sylva",
  rescueDuration: 2.8,

  dialogs: {
    cageHelpKey: "cage_help",
    rescueTitleKey: "rescue_sylva_title",
    rescueLineKey: "rescue_sylva_body",
    partyJoinKey: "rescue_sylva_join"
  },

  // Soft forest firefly lights
  torchLights: [
    { x: 84,  y: 620, radius: 34, color: "#b7ff7a", baseAlpha: 0.22, phase: 0.3 },
    { x: 224, y: 580, radius: 30, color: "#d4ff9c", baseAlpha: 0.20, phase: 1.7 },
    { x: 392, y: 604, radius: 32, color: "#a6f77b", baseAlpha: 0.22, phase: 2.9 },
    { x: 484, y: 642, radius: 28, color: "#d8ffb0", baseAlpha: 0.18, phase: 4.1 }
  ],

  assetKeys: {
    heroes: ["hero_knight", "hero_aria", "hero_sylva"],
    enemies: ["mob_treant", "mob_web_spider", "mob_spore_shroomie", "boss_spider_queen"],
    props: ["prop_cage_sylva"],
    walkFrames: ["hero_knight_walk1", "hero_knight_walk2", "hero_knight_walk3", "hero_knight_walk4"]
  },

  // Spider Queen signature skills (exact v3.0):
  //   1) Sky Web: cd 7.5s, 0.80x AoE, nets whole party 3.0s
  //   2) Venom Flood: cd 11.5s, 1.05x AoE + 5s venom poison DoT pool
  bossSkills: {
    boss_spider_queen: [
      {
        id: "sky_web",
        labelKey: "sky_web",
        initialDelay: 3.4,
        cooldown: 7.5,
        dmgMult: 0.80,
        webDuration: 3.0
      },
      {
        id: "venom_flood",
        labelKey: "venom_flood",
        initialDelay: 6.8,
        cooldown: 11.5,
        dmgMult: 1.05,
        dotDuration: 5.0
      }
    ]
  },

  // Wave 1 (5) + Wave 2 (5) + Wave 3 (5) = 15 mobs -> Wave 4 (Spider Queen Boss)
  waves: [
    { index: 1, labelKey: "wave_1", isBoss: false, enemies: ["mob_treant", "mob_web_spider", "mob_spore_shroomie", "mob_web_spider", "mob_treant"], stopX: 180 },
    { index: 2, labelKey: "wave_2", isBoss: false, enemies: ["mob_spore_shroomie", "mob_web_spider", "mob_treant", "mob_spore_shroomie", "mob_web_spider"], stopX: 620 },
    { index: 3, labelKey: "wave_3", isBoss: false, enemies: ["mob_treant", "mob_spore_shroomie", "mob_web_spider", "mob_treant", "mob_spore_shroomie"], stopX: 1100 },
    { index: 4, labelKey: "wave_boss", isBoss: true, enemies: ["boss_spider_queen"], stopX: 1660 }
  ]
});
