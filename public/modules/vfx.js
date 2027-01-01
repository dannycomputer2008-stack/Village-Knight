/* VK.VFX - Standalone Visual Effects module (v1.9)
 * Unidirectional layer: Levels -> Balance -> Combat -> Skills -> VFX -> Render -> UI
 * Owns emit(), update(dt), renderGround(), renderForeground(), renderUnitOverlay(),
 * hit-flash constants (0.32 / 0.08s, #ffe8bd), screenShake offset, and all pools.
 */
window.VK = window.VK || {};

VK.VFX = (function () {
  "use strict";

  var HIT_FLASH_MAX_ALPHA = 0.32;
  var HIT_FLASH_DURATION = 0.08;
  var HIT_FLASH_COLOR = "#ffe8bd";

  var floatingTexts = [];
  var slashArcs = [];
  var projectiles = [];
  var healRings = [];
  var skyWebCanopies = [];
  var venomPools = [];
  var sporeClouds = [];
  var shockwaves = [];
  var screechRings = [];
  var dispelWaves = [];
  var fearWaves = [];
  var groundCracks = [];
  var blockSparks = [];
  var crossSparks = [];
  var dustPuffs = [];
  var pebbles = [];
  var feathers = [];
  var curseBursts = [];
  var skidTrails = [];
  var afterimages = [];
  var particles = [];
  var holyWaves = [];
  var bossDissolves = [];
  var embers = [];
  var marchDustCooldown = 0;
  var banner = { labelKey: null, text: "", timer: 0, maxTimer: 1.8 };
  var levelRef = null;
  var spriteLookup = null;

  function tr(key) {
    return window.VK && VK.I18N ? VK.I18N.t(key) : key;
  }

  function clearPools() {
    floatingTexts = [];
    slashArcs = [];
    projectiles = [];
    healRings = [];
    skyWebCanopies = [];
    venomPools = [];
    sporeClouds = [];
    shockwaves = [];
    screechRings = [];
    dispelWaves = [];
    fearWaves = [];
    groundCracks = [];
    blockSparks = [];
    crossSparks = [];
    dustPuffs = [];
    pebbles = [];
    feathers = [];
    curseBursts = [];
    skidTrails = [];
    afterimages = [];
    particles = [];
    holyWaves = [];
    bossDissolves = [];
    marchDustCooldown = 0;
    banner = { labelKey: null, text: "", timer: 0, maxTimer: 1.8 };
  }

  function spawnEmber(randomY) {
    var lights = (levelRef && levelRef.torchLights) || [];
    if (!lights.length) {
      return { x: 270, y: 580, vx: 0, vy: -20, size: 2, life: 0, maxLife: 1.5, color: "#ffe37d" };
    }
    var src = lights[Math.floor(Math.random() * lights.length)];
    return {
      x: src.x + (Math.random() - 0.5) * 28,
      y: randomY ? (src.y - Math.random() * 160) : (src.y - 4),
      vx: (Math.random() - 0.5) * 16,
      vy: -(18 + Math.random() * 28),
      size: Math.random() < 0.35 ? 3 : 2,
      life: randomY ? Math.random() * 1.6 : 0,
      maxLife: 1.3 + Math.random() * 1.2,
      color: Math.random() < 0.45 ? "#ffe37d" : "#ff9b45"
    };
  }

  function init(levelDef, loadedSprites, resolveSpriteFn) {
    levelRef = levelDef || (VK.Levels ? VK.Levels.get() : null);
    spriteLookup = resolveSpriteFn || null;
    clearPools();
    embers = [];
    var emberCount = (levelRef && levelRef.torchLights && levelRef.torchLights.length) ? 30 : 0;
    for (var i = 0; i < emberCount; i++) embers.push(spawnEmber(true));
  }

  function spawnDustBurst(x, y, count) {
    for (var i = 0; i < (count || 3); i++) {
      dustPuffs.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y + (Math.random() - 0.5) * 4,
        vx: -28 - Math.random() * 28,
        vy: -10 - Math.random() * 16,
        r: 3 + Math.random() * 3,
        life: 0,
        maxLife: 0.36 + Math.random() * 0.22
      });
    }
  }

  function spawnPebbles(x, y, count) {
    for (var i = 0; i < (count || 6); i++) {
      var ang = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      var spd = 45 + Math.random() * 85;
      pebbles.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y - 2,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 15,
        size: 2 + Math.floor(Math.random() * 3),
        color: i % 2 === 0 ? "#8a7f76" : "#5a524c",
        life: 0,
        maxLife: 0.45 + Math.random() * 0.28
      });
    }
  }

  function spawnFeathers(x, y, count) {
    for (var i = 0; i < (count || 7); i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = 30 + Math.random() * 55;
      feathers.push({
        x: x, y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 6,
        color: i % 2 === 0 ? "#e85d38" : "#f7a440",
        life: 0,
        maxLife: 0.65 + Math.random() * 0.35
      });
    }
  }

  function emit(ev, state) {
    if (!ev || !ev.type) return;
    if (ev.type === "floating_text") {
      var nearCount = 0;
      for (var fi = 0; fi < floatingTexts.length; fi++) {
        var existing = floatingTexts[fi];
        if (existing.life < 0.55 && Math.abs(existing.x - ev.x) < 72 && Math.abs(existing.y - ev.y) < 52) {
          nearCount++;
        }
      }
      var fanOffsets = [0, -28, 28, -52, 52, -16, 16];
      var fx = ev.x + fanOffsets[nearCount % fanOffsets.length];
      var fy = ev.y - (nearCount > 0 ? Math.min(54, nearCount * 18) : 0);
      floatingTexts.push({
        x: fx, y: fy, vy: -44,
        textKey: ev.textKey || null,
        dmg: ev.dmg != null ? ev.dmg : null,
        text: ev.text,
        color: ev.color || "#fff1cf",
        scale: ev.scale || 1,
        life: 0, maxLife: ev.maxLife || 0.95
      });
    } else if (ev.type === "block_spark") {
      blockSparks.push({ x: ev.x, y: ev.y, life: 0, maxLife: 0.34 });
    } else if (ev.type === "dust_puff") {
      spawnDustBurst(ev.x, ev.y, ev.count || 5);
      spawnPebbles(ev.x, ev.y, 4);
      skidTrails.push({ x: ev.x + 28, y: ev.y + 1, len: 56, life: 0, maxLife: 0.45 });
    } else if (ev.type === "rooster_screech") {
      screechRings.push({ x: ev.x, y: ev.y, life: 0, maxLife: 0.60 });
      spawnFeathers(ev.x + 12, ev.y + 6, 8);
    } else if (ev.type === "fear_roar") {
      fearWaves.push({ x: ev.x, y: ev.y, life: 0, maxLife: 0.85 });
      for (var fi = 0; fi < 14; fi++) {
        var fang = (Math.PI * 2 * fi) / 14 + Math.random() * 0.2;
        var fspd = 50 + Math.random() * 80;
        particles.push({
          x: ev.x, y: ev.y, vx: Math.cos(fang) * fspd, vy: Math.sin(fang) * fspd - 10,
          size: fi % 2 === 0 ? 4 : 3,
          color: fi % 2 === 0 ? "#c86dff" : "#ff4b6e",
          life: 0, maxLife: 0.52 + Math.random() * 0.28
        });
      }
    } else if (ev.type === "clone_shatter") {
      for (var ci = 0; ci < 22; ci++) {
        var cang = Math.random() * Math.PI * 2;
        var cspd = 42 + Math.random() * 98;
        particles.push({
          x: ev.x + (Math.random() - 0.5) * 18,
          y: ev.y + (Math.random() - 0.5) * 24,
          vx: Math.cos(cang) * cspd,
          vy: Math.sin(cang) * cspd - 30,
          size: ci % 3 === 0 ? 5 : 3,
          color: ci % 2 === 0 ? "#b864ff" : "#5e2a7c",
          life: 0, maxLife: 0.48 + Math.random() * 0.30
        });
      }
      curseBursts.push({ x: ev.x, y: ev.y, color: "#c86dff", life: 0, maxLife: 0.40 });
    } else if (ev.type === "slash_arc") {
      slashArcs.push({
        x: ev.x, y: ev.y,
        color: ev.color || "#ffe37d",
        heavy: !!ev.heavy,
        life: 0, maxLife: ev.heavy ? 0.32 : 0.24
      });
      crossSparks.push({ x: ev.x + 22, y: ev.y + 6, size: ev.heavy ? 24 : 16, life: 0, maxLife: 0.22 });
      if (ev.heavy) {
        shockwaves.push({ x: ev.x + 24, y: ev.y + 42, color: "#ff6b4a", maxRadius: 64, life: 0, maxLife: 0.38 });
      }
    } else if (ev.type === "projectile") {
      projectiles.push({
        style: ev.style,
        sx: ev.sx, sy: ev.sy, tx: ev.tx, ty: ev.ty,
        life: 0, maxLife: 0.32
      });
    } else if (ev.type === "sky_web_canopy") {
      skyWebCanopies.push({ sx: ev.sx, sy: ev.sy, tx: ev.tx, ty: ev.ty, life: 0, maxLife: ev.duration || 2.0 });
    } else if (ev.type === "clear_web_canopy") {
      skyWebCanopies = [];
    } else if (ev.type === "dispel_wave") {
      dispelWaves.push({ x: ev.x, y: ev.y, life: 0, maxLife: 0.85 });
    } else if (ev.type === "spore_cloud") {
      sporeClouds.push({ x: ev.x, y: ev.y, vx: ev.vx || -112, life: 0, maxLife: ev.maxLife || 5.5 });
    } else if (ev.type === "venom_pool") {
      venomPools.push({ sx: ev.sx, sy: ev.sy, tx: ev.tx, ty: ev.ty, life: 0, sprayDur: ev.sprayDuration || 1.0, maxLife: ev.poolDuration || 5.0 });
    } else if (ev.type === "heal_ring") {
      healRings.push({ x: ev.x, y: ev.y, color: ev.color || "#8ef5a8", life: 0, maxLife: 0.65 });
    } else if (ev.type === "shockwave") {
      shockwaves.push({ x: ev.x, y: ev.y, color: ev.color || "#ff9b45", maxRadius: ev.radius || 82, life: 0, maxLife: 0.46 });
      groundCracks.push({ x: ev.x, y: ev.y, radius: Math.min(76, (ev.radius || 82) * 0.80), life: 0, maxLife: 1.55 });
      spawnPebbles(ev.x, ev.y, ev.pebbles || 9);
    } else if (ev.type === "afterimage") {
      var sk = ev.spriteKey;
      if (spriteLookup) sk = spriteLookup(ev.spriteKey, ev.isAtk);
      afterimages.push({
        spriteKey: sk,
        x: ev.x, y: ev.y, renderScale: ev.renderScale, life: 0, maxLife: 0.16
      });
    } else if (ev.type === "death_burst") {
      var count = ev.isBoss ? 36 : 16;
      for (var i = 0; i < count; i++) {
        var ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
        var spd = 40 + Math.random() * (ev.isBoss ? 120 : 75);
        particles.push({
          x: ev.x, y: ev.y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 35,
          size: Math.random() < 0.5 ? 4 : 3,
          color: i % 3 === 0 ? "#ffe37d" : (ev.isBoss ? "#70a84c" : "#d8c4a6"),
          life: 0, maxLife: 0.55 + Math.random() * 0.4
        });
      }
    } else if (ev.type === "renew_bloom") {
      // v4.22 Renew: green rejuvenation motes/leaves rising around the target
      for (var ri = 0; ri < 12; ri++) {
        particles.push({
          x: ev.x + (Math.random() - 0.5) * 44, y: ev.y - Math.random() * 18,
          vx: (Math.random() - 0.5) * 16, vy: -(34 + Math.random() * 38),
          size: ri % 3 === 0 ? 4 : 3, grav: -14,
          color: ri % 3 === 0 ? "#b8f7a8" : (ri % 3 === 1 ? "#5fd66a" : "#2e9e4f"),
          life: 0, maxLife: 0.75 + Math.random() * 0.35
        });
      }
      healRings.push({ x: ev.x, y: ev.y, color: "#5fd66a", life: 0, maxLife: 0.7 });
    } else if (ev.type === "pom_wave") {
      // v4.22 Prayer of Mending: golden holy wave rolling out from Aria over the party
      holyWaves.push({ x: ev.x, y: ev.y, life: 0, maxLife: 0.8 });
      for (var pi = 0; pi < 16; pi++) {
        var pang = (Math.PI * 2 * pi) / 16;
        particles.push({
          x: ev.x, y: ev.y, vx: Math.cos(pang) * 62, vy: Math.sin(pang) * 30 - 26,
          size: 3, grav: -20, color: pi % 2 ? "#ffe38f" : "#fff6d8",
          life: 0, maxLife: 0.55 + Math.random() * 0.25
        });
      }
    } else if (ev.type === "shield_cast") {
      // v4.22 Power Word: Shield cast: blue shards/sparkles snapping onto the target
      for (var si2 = 0; si2 < 14; si2++) {
        var sang = (Math.PI * 2 * si2) / 14;
        particles.push({
          x: ev.x + Math.cos(sang) * 40, y: ev.y - 34 + Math.sin(sang) * 44,
          vx: -Math.cos(sang) * 46, vy: -Math.sin(sang) * 46,
          size: 3, grav: 0, color: si2 % 2 ? "#9ce0ff" : "#e6f5ff",
          life: 0, maxLife: 0.42
        });
      }
      healRings.push({ x: ev.x, y: ev.y, color: "#9ce0ff", life: 0, maxLife: 0.6 });
    } else if (ev.type === "relic_proc") {
      // v4.22 passive relic trigger flashes (style: mend|thorns|shatter|overflow|cleanse)
      var procColors = {
        mend: ["#7fe3c4", "#c8ffe9"], thorns: ["#ff9d45", "#ff5b3e"],
        shatter: ["#bfe6ff", "#ffffff"], overflow: ["#ffd94d", "#9ce0ff"],
        cleanse: ["#fff3b0", "#ffffff"], deadeye: ["#ffd94d", "#fff6d8"],
        venom: ["#7ee787", "#2e9e4f"], venom_stack: ["#7ee787", "#b8f7a8"]
      };
      var pc = procColors[ev.style] || ["#ffffff", "#ffe38f"];
      var pn = ev.style === "shatter" ? 26 : (ev.style === "venom" ? 24 : (ev.style === "venom_stack" ? 5 : 12));
      for (var qi = 0; qi < pn; qi++) {
        var qang = Math.random() * Math.PI * 2;
        var qspd = ev.style === "shatter" ? 70 + Math.random() * 110 : 26 + Math.random() * 46;
        particles.push({
          x: ev.x + (Math.random() - 0.5) * 20, y: ev.y - 34 + (Math.random() - 0.5) * 30,
          vx: Math.cos(qang) * qspd + (ev.dx || 0), vy: Math.sin(qang) * qspd - (ev.style === "mend" || ev.style === "cleanse" ? 42 : 12),
          size: qi % 3 === 0 ? 4 : 3, grav: ev.style === "shatter" ? 150 : -16,
          color: pc[qi % 2], life: 0, maxLife: 0.5 + Math.random() * 0.3
        });
      }
      if (ev.style === "shatter") shockwaves.push({ x: ev.x, y: ev.y, color: "#9ce0ff", maxRadius: 92, life: 0, maxLife: 0.46 });
      if (ev.style === "venom") shockwaves.push({ x: ev.x, y: ev.y, color: "#5fd66a", maxRadius: 78, life: 0, maxLife: 0.46 });
      if (ev.style === "deadeye") healRings.push({ x: ev.x, y: ev.y, color: "#ffd94d", life: 0, maxLife: 0.6 });
      if (ev.style === "overflow") healRings.push({ x: ev.x, y: ev.y, color: "#ffd94d", life: 0, maxLife: 0.6 });
    } else if (ev.type === "boss_dissolve") {
      // v4.22 Boss defeat: white flash burst, then black corruption particles rise & fade
      bossDissolves.push({ x: ev.x, y: ev.y, w: ev.w || 130, h: ev.h || 170, life: 0, maxLife: ev.duration || 1.35, acc: 0 });
      for (var bi = 0; bi < 22; bi++) {
        var bang = Math.random() * Math.PI * 2;
        particles.push({
          x: ev.x + (Math.random() - 0.5) * 60, y: ev.y - 70 + (Math.random() - 0.5) * 90,
          vx: Math.cos(bang) * 55, vy: Math.sin(bang) * 55 - 18,
          size: 4, grav: 30, color: bi % 2 ? "#ffffff" : "#ffe8bd",
          life: 0, maxLife: 0.34 + Math.random() * 0.18
        });
      }
      shockwaves.push({ x: ev.x, y: ev.y, color: "#3a2a4a", maxRadius: 120, life: 0, maxLife: 0.6 });
    } else if (ev.type === "wave_banner") {
      banner = { labelKey: ev.labelKey || null, text: ev.label || "", timer: 1.75, maxTimer: 1.75 };
    }

    if (window.VK.UI && VK.UI.playSfx) VK.UI.playSfx(ev.type, ev.style);
  }

  function consumeEvents(state) {
    if (!state || !state.vfxEvents) return;
    while (state.vfxEvents.length > 0) {
      emit(state.vfxEvents.shift(), state);
    }
  }

  function update(dt, state) {
    if (state && (state.paused || state.levelUpOpen || state.levelUpPending)) return;
    if (state) consumeEvents(state);
    if (state && state.screenShake > 0) {
      state.screenShake = Math.max(0, state.screenShake - dt * 22);
    }

    if (state && state.phase === "MARCHING") {
      marchDustCooldown -= dt;
      if (marchDustCooldown <= 0) {
        marchDustCooldown = 0.14;
        var leader = state.heroes && state.heroes[0];
        if (leader) spawnDustBurst(leader.x - 10, leader.y + 1, 2);
      }
    }

    floatingTexts.forEach(function (t) { t.life += dt; t.y += t.vy * dt; t.vy *= 0.94; });
    floatingTexts = floatingTexts.filter(function (t) { return t.life < t.maxLife; });

    blockSparks.forEach(function (b) { b.life += dt; });
    blockSparks = blockSparks.filter(function (b) { return b.life < b.maxLife; });

    crossSparks.forEach(function (c) { c.life += dt; });
    crossSparks = crossSparks.filter(function (c) { return c.life < c.maxLife; });

    screechRings.forEach(function (r) { r.life += dt; });
    screechRings = screechRings.filter(function (r) { return r.life < r.maxLife; });
    dispelWaves.forEach(function (w) { w.life += dt; });
    dispelWaves = dispelWaves.filter(function (w) { return w.life < w.maxLife; });

    fearWaves.forEach(function (w) { w.life += dt; });
    fearWaves = fearWaves.filter(function (w) { return w.life < w.maxLife; });

    slashArcs.forEach(function (s) { s.life += dt; });
    slashArcs = slashArcs.filter(function (s) { return s.life < s.maxLife; });

    projectiles.forEach(function (p) {
      p.life += dt;
      if (p.life >= p.maxLife && p.style === "curse_orb") {
        curseBursts.push({ x: p.tx, y: p.ty, color: "#ff7d26", life: 0, maxLife: 0.36 });
      } else if (p.life >= p.maxLife && p.style === "web_orb") {
        curseBursts.push({ x: p.tx, y: p.ty, color: "#e8f0fa", life: 0, maxLife: 0.34 });
      } else if (p.life >= p.maxLife && p.style === "holy_orb") {
        curseBursts.push({ x: p.tx, y: p.ty, color: "#ffe38f", life: 0, maxLife: 0.4 });
      } else if (p.life >= p.maxLife && (p.style === "arrow" || p.style === "arrow_gold" || p.style === "arrow_pierce")) {
        crossSparks.push({ x: p.tx, y: p.ty, size: 15, life: 0, maxLife: 0.2 });
      }
    });
    projectiles = projectiles.filter(function (p) { return p.life < p.maxLife; });

    curseBursts.forEach(function (c) { c.life += dt; });
    curseBursts = curseBursts.filter(function (c) { return c.life < c.maxLife; });

    skidTrails.forEach(function (s) { s.life += dt; });
    skidTrails = skidTrails.filter(function (s) { return s.life < s.maxLife; });

    holyWaves.forEach(function (w) { w.life += dt; });
    holyWaves = holyWaves.filter(function (w) { return w.life < w.maxLife; });
    healRings.forEach(function (r) { r.life += dt; });
    healRings = healRings.filter(function (r) { return r.life < r.maxLife; });
    skyWebCanopies.forEach(function (c) { c.life += dt; });
    skyWebCanopies = skyWebCanopies.filter(function (c) { return c.life < c.maxLife; });
    venomPools.forEach(function (p) { p.life += dt; });
    venomPools = venomPools.filter(function (p) { return p.life < p.maxLife; });
    sporeClouds.forEach(function (sc) { sc.life += dt; sc.x += sc.vx * dt; });
    sporeClouds = sporeClouds.filter(function (sc) { return sc.x > -80 && sc.life < sc.maxLife; });

    shockwaves.forEach(function (w) { w.life += dt; });
    shockwaves = shockwaves.filter(function (w) { return w.life < w.maxLife; });

    groundCracks.forEach(function (c) { c.life += dt; });
    groundCracks = groundCracks.filter(function (c) { return c.life < c.maxLife; });

    dustPuffs.forEach(function (d) { d.life += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.r += dt * 11; });
    dustPuffs = dustPuffs.filter(function (d) { return d.life < d.maxLife; });

    pebbles.forEach(function (p) { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 240 * dt; });
    pebbles = pebbles.filter(function (p) { return p.life < p.maxLife; });

    feathers.forEach(function (f) {
      f.life += dt;
      f.x += f.vx * dt + Math.sin(f.life * 9) * 14 * dt;
      f.y += f.vy * dt;
      f.vy += 40 * dt;
      f.rot += f.vrot * dt;
    });
    feathers = feathers.filter(function (f) { return f.life < f.maxLife; });

    afterimages.forEach(function (a) { a.life += dt; });
    afterimages = afterimages.filter(function (a) { return a.life < a.maxLife; });

    bossDissolves.forEach(function (d) {
      d.life += dt; d.acc += dt * 85;
      while (d.acc >= 1) {
        d.acc -= 1;
        var fadeT = d.life / d.maxLife;
        particles.push({
          x: d.x + (Math.random() - 0.5) * d.w, y: d.y - Math.random() * d.h,
          vx: (Math.random() - 0.5) * 22, vy: -(30 + Math.random() * 55),
          size: Math.random() < 0.4 ? 5 : 3, grav: -26,
          color: Math.random() < 0.55 ? "#17111f" : (Math.random() < 0.5 ? "#3a2a4a" : "#5e2a7c"),
          life: 0, maxLife: 0.7 + Math.random() * 0.6
        });
        if (fadeT > 0.92) break;
      }
    });
    bossDissolves = bossDissolves.filter(function (d) { return d.life < d.maxLife; });
    particles.forEach(function (p) { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.grav != null ? p.grav : 120) * dt; });
    particles = particles.filter(function (p) { return p.life < p.maxLife; });

    for (var i = 0; i < embers.length; i++) {
      var e = embers[i];
      e.life += dt;
      e.x += e.vx * dt + Math.sin(e.life * 6 + i) * 10 * dt;
      e.y += e.vy * dt;
      if (e.life >= e.maxLife) embers[i] = spawnEmber(false);
    }

    if (banner.timer > 0) banner.timer = Math.max(0, banner.timer - dt);
  }

  function getShakeOffset(state) {
    if (!state || state.screenShake <= 0.1) return { x: 0, y: 0 };
    return {
      x: Math.round((Math.random() - 0.5) * state.screenShake * 1.6),
      y: Math.round((Math.random() - 0.5) * state.screenShake * 1.6)
    };
  }

  function drawHitFlash(ctx, flashImg, drawX, drawY, drawW, drawH, unit, alpha) {
    if (!flashImg || !unit || unit.hitFlash <= 0) return;
    var flashT = Math.min(1, unit.hitFlash / HIT_FLASH_DURATION);
    ctx.globalCompositeOperation = "source-atop";
    ctx.globalAlpha = Math.pow(flashT, 1.35) * HIT_FLASH_MAX_ALPHA * alpha;
    ctx.drawImage(flashImg, drawX, drawY, drawW, drawH);
    ctx.globalCompositeOperation = "source-over";
  }

  function renderUnitUnderlay(ctx, unit, state, drawH) {
    if (!unit.alive || unit.animState !== "attack") return;
    var at = Math.min(1, unit.animTimer / Math.max(0.01, unit.animDuration));
    if (unit.isBoss && !unit.isClone && at < 0.42) {
      var wt = at / 0.42;
      ctx.save();
      ctx.strokeStyle = "rgba(255, 68, 48, " + (0.42 + wt * 0.48).toFixed(3) + ")";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(unit.x - 44, unit.y + 4, 82 - wt * 28, 26 - wt * 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(220, 48, 36, " + (0.28 + wt * 0.25).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(unit.x + 12, unit.y - drawH + 10, 14 + wt * 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (unit.defId === "mob_scarecrow" && at < 0.55) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 118, 36, 0.45)";
      ctx.beginPath();
      ctx.arc(unit.x - 36, unit.y - 36, 12 + Math.sin(at * Math.PI) * 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function renderUnitOverlay(ctx, unit, state, footX, footY, drawH) {
    if (!unit.alive) return;

    // v4.2 Enraged Ogre King: NO floating dots or pulsing rings (dedicated red-eye sprites handle the look)
    if (unit.isBoss && unit.enraged && unit.alive) {
      ctx.save();
      ctx.font = "900 11px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ff5247";
      ctx.strokeStyle = "#1a0808";
      ctx.lineWidth = 3.5;
      var etag = "ENRAGED";
      ctx.strokeText(etag, footX, footY - drawH - 14);
      ctx.fillText(etag, footX, footY - drawH - 14);
      ctx.restore();
    }

    // v4.22 Last-Stand Plate active (<30% HP): steel-blue guard chevrons pulse
    if (unit.id === "knight" && unit.maxHp > 0 && (unit.hp / unit.maxHp) < 0.30 &&
        window.VK && VK.Relics && VK.Relics.has && VK.Relics.has("last_stand_plate")) {
      ctx.save();
      var lp = 0.5 + 0.5 * Math.sin(state.elapsed * 6);
      ctx.strokeStyle = "rgba(140, 190, 255, " + (0.55 + lp * 0.4).toFixed(3) + ")";
      ctx.lineWidth = 3;
      for (var li = 0; li < 2; li++) {
        var ly = footY - drawH * 0.62 + li * 14;
        ctx.beginPath();
        ctx.moveTo(footX - 22, ly); ctx.lineTo(footX, ly + 10); ctx.lineTo(footX + 22, ly);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Hero Stun stars
    if (unit.stunTimer > 0 && unit.team === "hero") {
      ctx.save();
      var syTop = footY - drawH - 12;
      for (var k = 0; k < 3; k++) {
        var ang = state.elapsed * 8 + (Math.PI * 2 * k) / 3;
        ctx.fillStyle = "#ffe37d";
        ctx.beginPath();
        ctx.arc(footX + Math.cos(ang) * 18, syTop + Math.sin(ang) * 5, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Hero Fear dark-purple trembling aura
    if (unit.fearTimer > 0 && unit.team === "hero") {
      ctx.save();
      var fy = footY - Math.round(drawH * 0.55);
      var pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 14);
      ctx.strokeStyle = "rgba(200, 108, 255, " + (0.45 + pulse * 0.35).toFixed(3) + ")";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(footX, fy, 28 + pulse * 6, 36 + pulse * 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function renderGround(ctx) {
    // Persistent radial ground cracks (Boss Club Slam)
    groundCracks.forEach(function (c) {
      var a = 1 - c.life / c.maxLife;
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = "#1c120d";
      ctx.lineWidth = 2.5;
      for (var i = 0; i < 6; i++) {
        var ang = (Math.PI * 2 * i) / 6 + 0.25;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(c.x + Math.cos(ang) * c.radius * 0.55, c.y + Math.sin(ang) * c.radius * 0.22);
        ctx.lineTo(c.x + Math.cos(ang + 0.14) * c.radius, c.y + Math.sin(ang + 0.14) * c.radius * 0.34);
        ctx.stroke();
      }
      ctx.restore();
    });

    // Cow ground skid trails
    skidTrails.forEach(function (s) {
      var a = 1 - s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = a * 0.55;
      ctx.strokeStyle = "#c95b45";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.len, s.y);
      ctx.stroke();
      ctx.restore();
    });

    dustPuffs.forEach(function (d) {
      var t = d.life / d.maxLife;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.55;
      ctx.fillStyle = "#d9c8ab";
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function renderForeground(ctx, state, sprites, manifest) {
    // Motion afterimages
    if (sprites && manifest) {
      afterimages.forEach(function (a) {
        var img = sprites[a.spriteKey];
        var meta = manifest.sprites[a.spriteKey];
        if (!img || !meta) return;
        var dw = Math.round(meta.width * a.renderScale);
        var dh = Math.round(meta.height * a.renderScale);
        var dx = Math.round(a.x - dw * (meta.anchor_x / meta.width));
        var dy = Math.round(a.y - dh * ((meta.anchor_y + 1) / meta.height));
        ctx.save();
        ctx.globalAlpha = (1 - a.life / a.maxLife) * 0.28;
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();
      });
    }

    pebbles.forEach(function (p) {
      var a = 1 - p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      ctx.restore();
    });

    feathers.forEach(function (f) {
      var a = 1 - f.life / f.maxLife;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.fillStyle = f.color;
      ctx.fillRect(-5, -2, 10, 4);
      ctx.restore();
    });

    // v4.13 Fix #2: Concentric sound waves strictly anchored at Rooster's beak, fanning leftward
    screechRings.forEach(function (r) {
      var t = r.life / r.maxLife;
      ctx.save();
      ctx.lineCap = "round";
      // Bright origin flash right on the rooster's beak mouth
      if (t < 0.45) {
        var fA = 1 - t / 0.45;
        ctx.globalAlpha = fA * 0.95;
        ctx.fillStyle = "#fff4b8";
        ctx.beginPath();
        ctx.arc(r.x, r.y, 4 + (1 - fA) * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffe066";
        ctx.lineWidth = 2;
        for (var ray = 0; ray < 3; ray++) {
          var ang = Math.PI * (0.76 + ray * 0.18);
          ctx.beginPath();
          ctx.moveTo(r.x + Math.cos(ang) * 5, r.y + Math.sin(ang) * 5);
          ctx.lineTo(r.x + Math.cos(ang) * 16, r.y + Math.sin(ang) * 16);
          ctx.stroke();
        }
      }
      // 4 expanding concentric arcs radiating directly from the beak point leftward toward the party
      for (var k = 0; k < 4; k++) {
        var kt = Math.max(0, Math.min(1, t - k * 0.11));
        if (kt <= 0) continue;
        var rad = 8 + kt * 195;
        ctx.globalAlpha = (1 - kt) * 0.94;
        ctx.strokeStyle = k % 2 === 0 ? "#ffe066" : "#ff9b42";
        ctx.lineWidth = 4.6 - k * 0.75;
        ctx.beginPath();
        ctx.arc(r.x, r.y, rad, Math.PI * 0.80, Math.PI * 1.12);
        ctx.stroke();
      }
      ctx.restore();
    });

    // Ogre King Fear Roar dark purple/red aura waves
    fearWaves.forEach(function (w) {
      var t = w.life / w.maxLife;
      ctx.save();
      for (var i = 0; i < 3; i++) {
        var rt = t - i * 0.16;
        if (rt <= 0 || rt >= 1) continue;
        var rad = 22 + rt * 260;
        ctx.globalAlpha = (1 - rt) * 0.86;
        ctx.strokeStyle = i === 0 ? "#ff4b6e" : (i === 1 ? "#c86dff" : "#6c24a8");
        ctx.lineWidth = (6 - i * 1.4) * (1 - rt * 0.45);
        ctx.beginPath();
        ctx.arc(w.x, w.y, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    });

    // v4.13 Fix #1: Moving purple spore clouds drifting left off-screen (distinct from Spider Queen green venom)
    sporeClouds.forEach(function (sc) {
      var pulse = Math.sin(sc.life * 8) * 3;
      ctx.save();
      // Deep purple outer mist (#4a1e6b)
      ctx.fillStyle = "rgba(74, 30, 107, 0.58)";
      ctx.beginPath();
      ctx.arc(sc.x, sc.y + pulse, 29, 0, Math.PI * 2);
      ctx.arc(sc.x + 18, sc.y - 8 - pulse * 0.6, 22, 0, Math.PI * 2);
      ctx.arc(sc.x - 17, sc.y + 6 + pulse * 0.5, 21, 0, Math.PI * 2);
      ctx.fill();
      // Bright violet inner billowing puffs (#a855f7)
      ctx.fillStyle = "rgba(168, 85, 247, 0.64)";
      ctx.beginPath();
      ctx.arc(sc.x - 4, sc.y - 4 + pulse * 0.5, 17, 0, Math.PI * 2);
      ctx.arc(sc.x + 12, sc.y + 4, 13, 0, Math.PI * 2);
      ctx.arc(sc.x - 14, sc.y - 2 - pulse * 0.3, 11, 0, Math.PI * 2);
      ctx.fill();
      // Pale lavender-pink highlight spores (#e9d5ff)
      ctx.fillStyle = "#e9d5ff";
      for (var sp = 0; sp < 5; sp++) {
        var px = sc.x - 22 + sp * 11 + Math.sin(sc.life * 9 + sp * 2.3) * 5;
        var py = sc.y - 13 + Math.cos(sc.life * 7 + sp * 1.9) * 10;
        ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
      }
      ctx.restore();
    });

    // Fix #7: Organic undulating green slime venom puddle with rising & popping bubbles
    venomPools.forEach(function (p) {
      var fade = p.life > p.maxLife - 0.8 ? Math.max(0, (p.maxLife - p.life) / 0.8) : 1.0;
      var grow = Math.min(1, p.life / 0.4);
      ctx.save();
      if (p.life < p.sprayDur) {
        var st = p.life / p.sprayDur;
        ctx.strokeStyle = "rgba(132, 232, 36, 0.88)";
        ctx.lineWidth = 11 - st * 4;
        ctx.beginPath();
        ctx.moveTo(p.sx, p.sy);
        ctx.quadraticCurveTo((p.sx + p.tx) * 0.5, p.sy - 56, p.tx + 26, p.ty - 4);
        ctx.stroke();
        ctx.strokeStyle = "rgba(218, 255, 130, 0.92)";
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      function traceSlime(rx, ry, wobbleAmp, phase) {
        ctx.beginPath();
        var segs = 28;
        for (var i = 0; i <= segs; i++) {
          var ang = (i / segs) * Math.PI * 2;
          var wob = 1 + Math.sin(ang * 3 + p.life * 3.2 + phase) * wobbleAmp
                      + Math.cos(ang * 5 - p.life * 2.4 + phase) * (wobbleAmp * 0.55);
          var x = p.tx + Math.cos(ang) * rx * grow * wob;
          var y = p.ty + Math.sin(ang) * ry * grow * wob;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }
      ctx.globalAlpha = 0.78 * fade;
      ctx.fillStyle = "#2d7c16";
      traceSlime(124, 30, 0.14, 0.0);
      ctx.fill();
      ctx.fillStyle = "#5ed024";
      traceSlime(104, 23, 0.16, 1.1);
      ctx.fill();
      ctx.fillStyle = "#a3f542";
      traceSlime(72, 14, 0.18, 2.3);
      ctx.fill();
      ctx.globalAlpha = 0.92 * fade;
      for (var bi = 0; bi < 7; bi++) {
        var cycle = (p.life * 1.35 + bi * 0.37) % 1.0;
        var bx = p.tx - 78 + bi * 26 + Math.sin(p.life * 2 + bi * 1.7) * 8;
        var by = p.ty - 4 + Math.cos(bi * 2.9) * 10;
        if (cycle < 0.72) {
          var rad = 2 + (cycle / 0.72) * 7;
          ctx.fillStyle = "#bfff6e";
          ctx.beginPath();
          ctx.arc(bx, by - rad * 0.4, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#f2ffd4";
          ctx.fillRect(Math.round(bx - rad * 0.4), Math.round(by - rad * 0.8), 2, 2);
        } else {
          var popR = 6 + ((cycle - 0.72) / 0.28) * 10;
          ctx.strokeStyle = "#dcff96";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(bx, by - 4, popR, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    });

    // v4.13 Fix #3: 3D frustum/tent-shaped soft draped rope canopy (narrow apex, wide elliptical base)
    skyWebCanopies.forEach(function (c) {
      var fade = c.life > c.maxLife - 0.35 ? Math.max(0, (c.maxLife - c.life) / 0.35) : 1.0;
      /* v4.17 Sky Web 4 stages: A shoot up (0-0.35s) B column falls (0.35-0.75s)
         C opens/expands (0.75-1.15s) D tent canopy (1.15s-end). Mechanics unchanged. */
      if (c.life < 0.35) {
        var pA = c.life / 0.35;
        var headX = c.sx + (c.tx - c.sx) * pA;
        var headY = c.sy + (300 - c.sy) * pA;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.lineCap = "round";
        ctx.strokeStyle = "rgba(244,248,255,0.95)";
        ctx.lineWidth = 7 - pA * 2;
        ctx.beginPath(); ctx.moveTo(c.sx, c.sy); ctx.lineTo(headX, headY); ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(headX, headY, 5 + pA * 3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        return;
      }
      if (c.life < 0.75) {
        var pB = (c.life - 0.35) / 0.40;
        var colBottom = 300 + (c.ty - 196 - 300) * pB * pB;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.lineCap = "round";
        ctx.strokeStyle = "rgba(244,248,255,0.92)";
        ctx.lineWidth = 10 + pB * 8;
        ctx.beginPath(); ctx.moveTo(c.tx, 300); ctx.lineTo(c.tx, colBottom); ctx.stroke();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.ellipse(c.tx, colBottom, 10 + pB * 14, 6 + pB * 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        return;
      }
      var pC = Math.min(1, (c.life - 0.75) / 0.40);
      var sway = pC >= 1 ? Math.sin(c.life * 4.2) * 3.5 : 0;
      var apexX = c.tx + sway * 0.25;
      var apexY = 300 + (c.ty - 196 - 300) * pC;
      var baseRx = 18 + (114 - 18) * pC;
      var baseRy = 4 + (22 - 4) * pC;
      var baseCy = c.ty - 2;
      var topRx = 6 + (14 - 6) * pC;
      var topRy = 2 + (4 - 2) * pC;
      var spokes = 8;

      function spokePoint(i, frac) {
        // Angle mapped around ellipse: 0..PI is front face (facing viewer), PI..2*PI is back face
        var ang = (i / spokes) * Math.PI * 2;
        var rx = topRx + (baseRx - topRx) * frac;
        var ry = topRy + (baseRy - topRy) * frac;
        // Slight inward concave droop to give soft draped tent silhouette (not straight rigid cone)
        var bow = Math.sin(frac * Math.PI) * 14 * (0.3 + 0.7 * pC);
        var cx = apexX + (c.tx - apexX) * frac + sway * frac * 0.35;
        var cy = apexY + (baseCy - apexY) * frac + Math.sin(frac * Math.PI) * 6;
        var x = cx + Math.cos(ang) * Math.max(6, rx - bow * 0.75);
        var y = cy + Math.sin(ang) * ry;
        return { x: x, y: y, isFront: Math.sin(ang) >= -0.05 };
      }

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Shooting anchor cord from Spider Queen's raised tail up to tent apex
      if (c.life < 0.48) {
        ctx.globalAlpha = fade * (1 - c.life / 0.48 * 0.35);
        ctx.strokeStyle = "rgba(244, 248, 255, 0.92)";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(c.sx, c.sy);
        ctx.quadraticCurveTo(c.sx - 12, Math.min(c.sy, apexY) - 42, apexX, apexY);
        ctx.stroke();
      }

      // Soft translucent tent veil for 3D canopy volume
      ctx.globalAlpha = fade * 0.14;
      ctx.fillStyle = "#e8f2ff";
      var pL = spokePoint(spokes / 2, 1);
      var pR = spokePoint(0, 1);
      ctx.beginPath();
      ctx.moveTo(apexX - topRx, apexY);
      ctx.quadraticCurveTo(apexX - baseRx * 0.55, (apexY + baseCy) * 0.55, pL.x, pL.y);
      ctx.ellipse(c.tx, baseCy, baseRx, baseRy, 0, Math.PI, 0, true);
      ctx.quadraticCurveTo(apexX + baseRx * 0.55, (apexY + baseCy) * 0.55, apexX + topRx, apexY);
      ctx.closePath();
      ctx.fill();

      // Back pass (translucent softer depth cords behind heroes)
      var ringFracs = [0.24, 0.48, 0.72, 0.96];
      ctx.strokeStyle = "rgba(220, 232, 248, 0.45)";
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = fade;
      for (var bi = 0; bi < spokes; bi++) {
        var bp0 = spokePoint(bi, 0);
        if (bp0.isFront) continue;
        var bpM = spokePoint(bi, 0.52);
        var bp1 = spokePoint(bi, 1.0);
        ctx.beginPath();
        ctx.moveTo(bp0.x, bp0.y);
        ctx.quadraticCurveTo(bpM.x, bpM.y + 4, bp1.x, bp1.y);
        ctx.stroke();
      }
      ringFracs.forEach(function (rf) {
        ctx.beginPath();
        for (var i = 0; i < spokes; i++) {
          var a = spokePoint(i, rf);
          var b = spokePoint((i + 1) % spokes, rf);
          if (a.isFront && b.isFront) continue;
          var mx = (a.x + b.x) * 0.5;
          var my = (a.y + b.y) * 0.5 + (6 + rf * 7);
          ctx.moveTo(a.x, a.y);
          ctx.quadraticCurveTo(mx, my, b.x, b.y);
        }
        ctx.stroke();
      });

      // Front pass: scalloped catenary horizontal rope rings + soft inward-curved radial ropes
      ctx.strokeStyle = "#f4f8ff";
      ringFracs.forEach(function (rf, ri) {
        ctx.lineWidth = ri === ringFracs.length - 1 ? 2.6 : 1.9;
        ctx.beginPath();
        for (var i = 0; i < spokes; i++) {
          var a = spokePoint(i, rf);
          var b = spokePoint((i + 1) % spokes, rf);
          if (!a.isFront && !b.isFront) continue;
          var mx = (a.x + b.x) * 0.5 + sway * 0.18;
          var sag = (ri === ringFracs.length - 1 ? 10 : 7 + rf * 9);
          var my = (a.y + b.y) * 0.5 + sag;
          ctx.moveTo(a.x, a.y);
          ctx.quadraticCurveTo(mx, my, b.x, b.y);
        }
        ctx.stroke();
      });

      // Front radial main cords + soft curling bottom rope tails
      ctx.lineWidth = 2.3;
      for (var fi = 0; fi < spokes; fi++) {
        var p0 = spokePoint(fi, 0);
        if (!p0.isFront) continue;
        var pM = spokePoint(fi, 0.52);
        var p1 = spokePoint(fi, 1.0);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.quadraticCurveTo(pM.x, pM.y + 4, p1.x, p1.y);
        ctx.stroke();
        // Drooping soft rope tail on bottom rim
        var dir = fi % 2 === 0 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.quadraticCurveTo(p1.x + dir * 7, p1.y + 8, p1.x + dir * 3, p1.y + 14);
        ctx.stroke();
      }

      // Gathered top silk knot ring
      ctx.lineWidth = 3.0;
      ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(apexX, apexY, topRx * 0.85, topRy * 0.9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // v4.14: Aria Passive Dispel golden-white holy-light rings expanding across the party
    dispelWaves.forEach(function (w) {
      var t = w.life / w.maxLife;
      ctx.save();
      if (t < 0.55) {
        var ca = (1 - t / 0.55) * 0.55;
        var grd = ctx.createRadialGradient(w.x, w.y, 4, w.x, w.y, 58 + t * 90);
        grd.addColorStop(0, "rgba(255, 250, 214, " + ca.toFixed(3) + ")");
        grd.addColorStop(0.5, "rgba(255, 216, 102, " + (ca * 0.55).toFixed(3) + ")");
        grd.addColorStop(1, "rgba(255, 216, 102, 0)");
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.arc(w.x, w.y, 58 + t * 90, 0, Math.PI * 2);
        ctx.fill();
      }
      for (var ri = 0; ri < 3; ri++) {
        var rt = t - ri * 0.14;
        if (rt <= 0 || rt >= 1) continue;
        var rad = 18 + rt * 195;
        ctx.globalAlpha = (1 - rt) * 0.92;
        ctx.strokeStyle = ri === 0 ? "#fffbe6" : (ri === 1 ? "#ffe073" : "#b8f7e6");
        ctx.lineWidth = (5.5 - ri * 1.2) * (1 - rt * 0.4);
        ctx.beginPath();
        ctx.arc(w.x, w.y, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = "#fffbe6";
      ctx.globalAlpha = (1 - t) * 0.95;
      for (var si = 0; si < 8; si++) {
        var ang = (si / 8) * Math.PI * 2 + t * 0.5;
        var sr = 16 + t * 155;
        var sx = Math.round(w.x + Math.cos(ang) * sr);
        var sy = Math.round(w.y + Math.sin(ang) * sr * 0.72);
        ctx.fillRect(sx - 1, sy - 5, 2, 10);
        ctx.fillRect(sx - 5, sy - 1, 10, 2);
      }
      ctx.restore();
    });

    holyWaves.forEach(function (w) {
      var t = w.life / w.maxLife;
      ctx.save();
      for (var ri2 = 0; ri2 < 2; ri2++) {
        var rt = t - ri2 * 0.18;
        if (rt <= 0 || rt >= 1) continue;
        ctx.globalAlpha = (1 - rt) * 0.9;
        ctx.strokeStyle = ri2 === 0 ? "#ffe38f" : "#fff6d8";
        ctx.lineWidth = 5 * (1 - rt * 0.5);
        ctx.beginPath();
        ctx.ellipse(w.x, w.y, 24 + rt * 190, 10 + rt * 62, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    });

    healRings.forEach(function (r) {
      var t = r.life / r.maxLife;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, 18 + t * 34, 8 + t * 14, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    projectiles.forEach(function (p) {
      var t = Math.min(1, p.life / p.maxLife);
      var x = p.sx + (p.tx - p.sx) * t;
      var y = p.sy + (p.ty - p.sy) * t - Math.sin(t * Math.PI) * 34;
      ctx.save();
      if (p.style === "web_orb") {
        ctx.strokeStyle = "rgba(232, 240, 250, 0.72)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 10, y); ctx.lineTo(x + 10, y);
        ctx.moveTo(x, y - 10); ctx.lineTo(x, y + 10);
        ctx.moveTo(x - 7, y - 7); ctx.lineTo(x + 7, y + 7);
        ctx.moveTo(x + 7, y - 7); ctx.lineTo(x - 7, y + 7);
        ctx.stroke();
        ctx.fillStyle = "#f4f8ff";
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.style === "curse_orb") {
        for (var i = 1; i <= 5; i++) {
          var bt = Math.max(0, t - i * 0.05);
          var bx = p.sx + (p.tx - p.sx) * bt;
          var by = p.sy + (p.ty - p.sy) * bt - Math.sin(bt * Math.PI) * 34;
          ctx.fillStyle = "rgba(255, 130, 32, " + (0.45 - i * 0.08).toFixed(2) + ")";
          ctx.beginPath();
          ctx.arc(bx, by, 10 - i * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "#ff7d26";
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff09c";
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.style === "arrow" || p.style === "arrow_gold" || p.style === "arrow_pierce") {
        // v4.23: arrow_gold = Deadeye guaranteed crit, arrow_pierce = Piercing Crits through-shot
        var bt2 = Math.min(1, t + 0.02);
        var nx = p.sx + (p.tx - p.sx) * bt2;
        var ny = p.sy + (p.ty - p.sy) * bt2 - Math.sin(bt2 * Math.PI) * 34;
        var ang2 = Math.atan2(ny - y, nx - x);
        if (p.style !== "arrow") {
          ctx.strokeStyle = p.style === "arrow_gold" ? "rgba(255, 217, 77, 0.55)" : "rgba(191, 230, 255, 0.55)";
          ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(x - Math.cos(ang2) * 44, y - Math.sin(ang2) * 44); ctx.lineTo(x, y); ctx.stroke();
        }
        ctx.translate(x, y); ctx.rotate(ang2);
        ctx.strokeStyle = p.style === "arrow_gold" ? "#d9a952" : (p.style === "arrow_pierce" ? "#bfe6ff" : "#8a5a2b"); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(12, 0); ctx.stroke();
        ctx.fillStyle = p.style === "arrow_gold" ? "#ffe38f" : "#e8eef4";
        ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(10, -4); ctx.lineTo(10, 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = p.style === "arrow_gold" ? "#ffd94d" : "#5fd66a";
        ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-27, -6); ctx.lineTo(-24, 0); ctx.lineTo(-27, 6); ctx.closePath(); ctx.fill();
      } else if (p.style === "holy_orb") {
        for (var hi = 1; hi <= 5; hi++) {
          var ht = Math.max(0, t - hi * 0.05);
          var hx = p.sx + (p.tx - p.sx) * ht;
          var hy = p.sy + (p.ty - p.sy) * ht - Math.sin(ht * Math.PI) * 34;
          ctx.fillStyle = "rgba(255, 227, 143, " + (0.5 - hi * 0.09).toFixed(2) + ")";
          ctx.beginPath(); ctx.arc(hx, hy, 9 - hi * 1.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = "#ffe38f";
        ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = "#ffe37d";
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    curseBursts.forEach(function (c) {
      var t = c.life / c.maxLife;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = c.color || "#ff7d26";
      ctx.lineWidth = 4 * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(c.x, c.y, 12 + t * 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    blockSparks.forEach(function (b) {
      var t = b.life / b.maxLife;
      var r = 14 + t * 28;
      ctx.save();
      ctx.fillStyle = "rgba(255, 224, 120, " + ((1 - t) * 0.28).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(b.x, b.y, r * 0.9, -Math.PI * 0.62, Math.PI * 0.62);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 232, 148, " + (1 - t).toFixed(3) + ")";
      ctx.lineWidth = 4 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, -Math.PI * 0.65, Math.PI * 0.65);
      ctx.stroke();
      for (var i = 0; i < 6; i++) {
        var ang = -0.9 + i * 0.36;
        ctx.beginPath();
        ctx.moveTo(b.x + Math.cos(ang) * (r * 0.5), b.y + Math.sin(ang) * (r * 0.5));
        ctx.lineTo(b.x + Math.cos(ang) * (r + 10), b.y + Math.sin(ang) * (r + 10));
        ctx.stroke();
      }
      ctx.restore();
    });

    slashArcs.forEach(function (s) {
      var t = s.life / s.maxLife;
      var r = (s.heavy ? 56 : 42) + t * 14;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(-0.55);
      ctx.globalAlpha = 1 - t;
      ctx.lineCap = "round";
      ctx.strokeStyle = s.heavy ? "#ff5b3e" : "#ffd859";
      ctx.lineWidth = (s.heavy ? 18 : 13) * (1 - t * 0.55);
      ctx.beginPath();
      ctx.arc(0, 0, r, -Math.PI * 0.72, Math.PI * 0.46);
      ctx.stroke();
      ctx.strokeStyle = "#fffef4";
      ctx.lineWidth = (s.heavy ? 7 : 5) * (1 - t * 0.55);
      ctx.beginPath();
      ctx.arc(0, 0, r, -Math.PI * 0.66, Math.PI * 0.40);
      ctx.stroke();
      ctx.restore();
    });

    crossSparks.forEach(function (c) {
      var t = c.life / c.maxLife;
      var s = c.size * (0.6 + t * 0.8);
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = "#fff7d6";
      ctx.lineWidth = 3 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.moveTo(c.x - s, c.y); ctx.lineTo(c.x + s, c.y);
      ctx.moveTo(c.x, c.y - s); ctx.lineTo(c.x, c.y + s);
      ctx.stroke();
      ctx.restore();
    });

    shockwaves.forEach(function (w) {
      var t = w.life / w.maxLife;
      ctx.save();
      ctx.strokeStyle = w.color;
      ctx.globalAlpha = (1 - t) * 0.88;
      ctx.lineWidth = 7 * (1 - t * 0.65);
      ctx.beginPath();
      ctx.ellipse(w.x, w.y, 16 + t * w.maxRadius, 8 + t * w.maxRadius * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    particles.forEach(function (p) {
      ctx.save();
      ctx.globalAlpha = 1 - p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      ctx.restore();
    });

    embers.forEach(function (e) {
      var fade = Math.sin((e.life / e.maxLife) * Math.PI);
      ctx.save();
      ctx.globalAlpha = fade * 0.85;
      ctx.fillStyle = e.color;
      ctx.fillRect(Math.round(e.x), Math.round(e.y), e.size, e.size);
      ctx.restore();
    });

    floatingTexts.forEach(function (t) {
      var a = t.life < 0.6 ? 1 : 1 - (t.life - 0.6) / 0.35;
      var txt = t.textKey && t.dmg != null ? (tr(t.textKey) + " -" + t.dmg) : (t.textKey ? tr(t.textKey) : t.text);
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.font = "900 " + Math.round(21 * t.scale) + "px 'Courier New', monospace";
      ctx.textAlign = "center";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#18131c";
      ctx.strokeText(txt, Math.round(t.x), Math.round(t.y));
      ctx.fillStyle = t.color;
      ctx.fillText(txt, Math.round(t.x), Math.round(t.y));
      ctx.restore();
    });

    var dialogs = (state && state.level && state.level.dialogs) || {};
    if (state && state.phase === "RESCUE") {
      ctx.save();
      ctx.fillStyle = "rgba(20, 14, 24, 0.90)";
      ctx.strokeStyle = "#e5b856";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(36, 200, 468, 108, 8);
      ctx.fill();
      ctx.stroke();
      ctx.font = "900 18px Georgia, serif";
      ctx.fillStyle = "#ffe28a";
      ctx.textAlign = "center";
      ctx.fillText(tr(dialogs.rescueTitleKey || "rescue_title"), 270, 232);
      ctx.font = "600 13px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = "#f4e8d2";
      ctx.fillText(tr(dialogs.rescueLineKey || "rescue_line"), 270, 260);
      ctx.font = "800 12px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = "#8ef5a8";
      ctx.fillText(tr(dialogs.partyJoinKey || "party_join"), 270, 286);
      ctx.restore();
    } else if (banner.timer > 0 && (banner.labelKey || banner.text)) {
      var bt = banner.timer / banner.maxTimer;
      var ba = bt > 0.8 ? (1 - bt) / 0.2 : (bt < 0.2 ? bt / 0.2 : 1);
      var bText = banner.labelKey ? tr(banner.labelKey) : banner.text;
      ctx.save();
      ctx.globalAlpha = ba;
      ctx.fillStyle = "rgba(20, 14, 24, 0.78)";
      ctx.fillRect(90, 268, 360, 56);
      ctx.strokeStyle = "#d9a952";
      ctx.lineWidth = 2;
      ctx.strokeRect(90, 268, 360, 56);
      ctx.font = "900 24px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffe39e";
      ctx.fillText(bText, 270, 304);
      ctx.restore();
    }
  }

  return {
    HIT_FLASH_MAX_ALPHA: HIT_FLASH_MAX_ALPHA,
    HIT_FLASH_DURATION: HIT_FLASH_DURATION,
    HIT_FLASH_COLOR: HIT_FLASH_COLOR,
    init: init,
    clearPools: clearPools,
    emit: emit,
    consumeEvents: consumeEvents,
    update: update,
    renderGround: renderGround,
    renderForeground: renderForeground,
    renderUnitUnderlay: renderUnitUnderlay,
    renderUnitOverlay: renderUnitOverlay,
    drawHitFlash: drawHitFlash,
    getShakeOffset: getShakeOffset
  };
})();
