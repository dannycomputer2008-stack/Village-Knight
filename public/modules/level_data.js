/* VK.LevelData - Backward-compatible shim backed by VK.Levels.get(defaultId) (v1.9) */
window.VK = window.VK || {};

VK.LevelData = (function () {
  "use strict";
  var def = VK.Levels.get();
  return {
    VERSION: def.version,
    CANVAS_W: def.canvasW,
    CANVAS_H: def.canvasH,
    WORLD_W: def.worldW,
    MAX_CAMERA_X: def.maxCameraX,
    ROAD_BAND_Y: def.roadYBounds,
    ZONE_ID: def.zoneId,
    ZONE_NAME_KEY: def.nameKey,
    PARTY_START: def.partyStart,
    HERO_ORDER: def.heroOrder,
    HERO_SLOTS: def.heroSlots,
    ENEMY_SLOTS: def.enemySlots,
    BOSS_SLOT: def.bossSlot,
    MARCH_SPEED: def.marchSpeed,
    CAMERA_STOPS: def.cameraStops,
    CAGE_WORLD_X: def.cageWorldX,
    CAGE_GROUND_Y: def.cageGroundY,
    TORCH_LIGHTS: def.torchLights,
    WAVES: def.waves
  };
})();
