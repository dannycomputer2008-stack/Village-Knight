/* Zone 1: Village — Self-contained level definition (v4.9) */
window.VK = window.VK || {};

VK.Levels.register("village", {
  version: "v4.9",
  zoneId: 1,
  nameKey: "zone_village",
  canvasW: 540,
  canvasH: 960,
  worldW: 2240,
  maxCameraX: 1700,
  backgroundKey: "bg_village_wide",
  backgroundFile: "assets/bg_village_wide.png",
  marchSpeed: 165,

  // Flat cobblestone road band measured horizontally on bg_village_wide.png (2240x960)
  roadYBounds: {
    topCurb: 681,
    bottomCurb: 825,
    minY: 706,
    maxY: 802
  },

  cameraStops: [180, 620, 1100, 1660],

  // Zone 1 Village kill threshold & concurrent mob cap
  killNeed: 13,
  maxConcurrent: 3,

  // Solo Knight start; Aria joins dynamically after iron cage rescue
  partyStart: ["knight"],
  heroOrder: ["knight", "aria"],
  heroSlots: {
    knight: { x: 168, y: 760, slotIndex: 0 },
    aria:   { x: 96,  y: 782, slotIndex: 1 }
  },
  enemySlots: [
    { x: 306, y: 718 },
    { x: 324, y: 790 },
    { x: 418, y: 774 },
    { x: 412, y: 716 }
  ],
  bossSlot: { x: 342, y: 748 },

  // Rescue cage anchored in Boss plaza (no floating oval shadow)
  cagePropKey: "prop_cage_aria",
  cageWorldX: 2122,
  cageGroundY: 740,
  rescueHeroId: "aria",
  rescueDuration: 2.8,

  dialogs: {
    cageHelpKey: "cage_help",
    rescueTitleKey: "rescue_title",
    rescueLineKey: "rescue_line",
    partyJoinKey: "party_join"
  },

  torchLights: [
    { x: 64,  y: 590, radius: 46, color: "#ffab40", baseAlpha: 0.30, phase: 0.0 },
    { x: 180, y: 560, radius: 44, color: "#ffbc52", baseAlpha: 0.28, phase: 1.4 },
    { x: 340, y: 540, radius: 42, color: "#ffab40", baseAlpha: 0.28, phase: 2.7 },
    { x: 470, y: 575, radius: 46, color: "#ff9e3d", baseAlpha: 0.30, phase: 3.9 }
  ],

  assetKeys: {
    heroes: ["hero_knight", "hero_aria"],
    enemies: ["mob_rooster", "mob_cow", "mob_scarecrow", "boss_ogre_king"],
    props: ["prop_cage_aria"],
    walkFrames: ["hero_knight_walk1", "hero_knight_walk2", "hero_knight_walk3", "hero_knight_walk4"]
  },

  // v4.6 Ogre King signature skills:
  //   1) Club Slam: 2.0s whole-party stun
  //   2) Roar Summon: summons 2 killable Mini Ogres (replaces fake clones & knightFearT)
  //   Passive: Low-HP Enrage (<= 35% HP -> atkInterval x 0.5 + glowing red eyes)
  bossSkills: {
    boss_ogre_king: [
      {
        id: "club_slam",
        labelKey: "club_slam",
        initialDelay: 5.5,
        cooldown: 11.0,
        stunDuration: 2.0,
        dmgMult: 1.20
      },
      {
        id: "summon_mini_ogres",
        labelKey: "summon_roar",
        initialDelay: 8.5,
        cooldown: 16.0,
        dmgMult: 0.70,
        summonCount: 2,
        summonKey: "mob_mini_ogre",
        summonOffsets: [
          { x: -78, y: 24 },
          { x: -58, y: -20 }
        ]
      }
    ]
  },

  bossEnrage: {
    boss_ogre_king: {
      hpThreshold: 0.35,
      atkIntervalMult: 0.50,
      labelKey: "enraged"
    }
  },

  // Wave 1 (4) + Wave 2 (4) + Wave 3 (5) = 13 mobs -> Wave 4 (Ogre King Boss)
  waves: [
    { index: 1, labelKey: "wave_1", isBoss: false, enemies: ["mob_cow", "mob_scarecrow", "mob_rooster", "mob_cow"], stopX: 180 },
    { index: 2, labelKey: "wave_2", isBoss: false, enemies: ["mob_scarecrow", "mob_rooster", "mob_cow", "mob_scarecrow"], stopX: 620 },
    { index: 3, labelKey: "wave_3", isBoss: false, enemies: ["mob_cow", "mob_scarecrow", "mob_rooster", "mob_cow", "mob_rooster"], stopX: 1100 },
    { index: 4, labelKey: "wave_boss", isBoss: true, enemies: ["boss_ogre_king"], stopX: 1660 }
  ]
});
