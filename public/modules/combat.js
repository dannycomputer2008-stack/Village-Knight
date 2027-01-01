/* VK.Combat - v4.2 Zone 1 combat engine
 * - Removes fake Ogre clones & knightFearT
 * - Ogre King Skill 1: Club Slam (2s stun)
 * - Ogre King Skill 2: Roar Summon (2 killable Mini Ogres)
 * - Ogre King Passive: Low-HP Enrage (<= 35% HP -> atkInterval x 0.5 + glowing red eyes VFX)
 */
window.VK = window.VK || {};

VK.Combat = (function () {
  "use strict";

  var HIT_FLASH_DURATION = 0.08;
  var BLOCK_POSE_DURATION = 0.30;

  function tr(key) {
    return window.VK && VK.I18N ? VK.I18N.t(key) : key;
  }

  function createRng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function buildHeroUnit(level, id, rng) {
    var def = VK.Balance.HERO_DEFS[id];
    var slot = level.heroSlots[id];
    return {
      id: id,
      team: "hero",
      name: def.name,
      nameKey: "hero_" + id,
      role: def.role,
      spriteKey: def.spriteKey,
      portraitKey: def.portraitKey,
      renderScale: def.renderScale,
      baseX: slot.x,
      baseY: slot.y,
      x: slot.x,
      y: slot.y,
      hp: def.maxHp,
      maxHp: def.maxHp,
      mp: 0,
      maxMp: def.maxMp,
      atk: def.atk,
      heal: def.heal || 0,
      armor: def.armor || 0,
      def: def.def || 0,
      defMelee: 0,
      defRanged: 0,
      defAoe: 0,
      atkInterval: def.atkInterval,
      atkTimer: id === "knight" ? 0.12 : (0.5 + rng() * 0.4),
      blockChance: def.blockChance || 0,
      blockWin: 0,
      blockCd: 0,
      critChance: def.critChance || 0,
      mpRegen: def.mpRegen || 0,
      skillCost: def.skillCost || 999,
      alive: true,
      animState: "idle",
      animTimer: 0,
      animDuration: 0,
      animDirX: 0,
      animDirY: 0,
      blockTimer: 0,
      stunTimer: 0,
      fearTimer: 0,
      hitFlash: 0,
      squash: 0,
      shakeX: 0,
      deathFade: 1.0,
      breathPhase: rng() * Math.PI * 2,
      lastAfterimage: 0
    };
  }

  function headFloatY(target, extra) {
    if (!target) return 580;
    if (target.isBoss) return target.baseY - (target.defId === "boss_spider_queen" ? 196 : 226) - (extra || 0);
    if (target.team === "hero") return target.baseY - 148 - (extra || 0);
    return target.baseY - (target.defId === "mob_treant" ? 148 : (target.defId === "mob_scarecrow" ? 138 : 118)) - (extra || 0);
  }

  function createState(startWaveIndex, seed, startAtCombat, levelId, opts) {
    var level = VK.Levels.get(levelId);
    var rng = createRng(seed || 20261231);
    var heroes = level.partyStart.map(function (id) {
      return buildHeroUnit(level, id, rng);
    });

    var wIdx = Math.max(0, Math.min(level.waves.length - 1, startWaveIndex || 0));
    var wave = level.waves[wIdx];

    var state = {
      levelId: level.id,
      level: level,
      zoneIdx: (level.zoneId || 1) - 1,
      zoneNameKey: level.nameKey,
      phase: startAtCombat ? "COMBAT" : "MARCHING",
      waveIndex: wIdx,
      killsInZone: 0,
      cameraX: startAtCombat ? wave.stopX : 0,
      cageWorldX: level.cageWorldX,
      cageGroundY: level.cageGroundY,
      cageRescued: false,
      rescueTimer: 0,
      bossDeathTimer: null,
      waveClearTimer: 0,
      victory: false,
      defeat: false,
      paused: false,
      elapsed: 0,
      screenShake: 0,
      playerLevel: 1,
      xp: 0,
      xpNeed: VK.Balance.XP_NEED_INIT,
      pendingLevels: 0,
      levelUpDelay: 0,
      levelUpOpen: false,
      levelUpChoices: [],
      rerollLeft: 1,
      seenUpgrades: {},
      stacks: {},
      autoUpgrade: !!(opts && opts.autoUpgrade),
      upgradePicker: (opts && opts.upgradePicker) || null,
      upgradeLog: [],
      heroes: heroes,
      enemies: [],
      vfxEvents: [],
      sporeClouds: [],
      rng: rng,
      enemyCounter: 0,
      stats: {
        blocks: 0,
        autoBlocks: 0,
        passiveBlocks: 0,
        clubSlamCount: 0,
        summonRoarCount: 0,
        miniOgresSummoned: 0,
        miniOgresKilled: 0,
        enrageTriggered: 0,
        deathBlasts: 0,
        roosterStuns: 0,
        levelUps: 0
      }
    };

    if (startAtCombat) {
      spawnWave(state, wIdx);
    }
    return state;
  }

  function markSeenUpgrades(state, choices) {
    if (!state.seenUpgrades) state.seenUpgrades = {};
    (choices || []).forEach(function (u) { state.seenUpgrades[u.id] = true; });
  }

  function getBossCounterPityId(state) {
    var lv = state && state.level;
    var counterId = lv && lv.bossCounterUpgrade;
    if (!counterId) return null;
    if (state.seenUpgrades && state.seenUpgrades[counterId]) return null;
    var killNeed = (lv && lv.killNeed) || 15;
    // Trigger pity as soon as player enters the back half of the map before the Boss
    if ((state.killsInZone || 0) >= Math.floor(killNeed * 0.45) || state.waveIndex >= ((lv.waves || []).length - 2)) {
      return counterId;
    }
    return null;
  }

  function openLevelUpModal(state) {
    if (state.pendingLevels <= 0) return;
    var joined = state.heroes.map(function (h) { return h.id; });
    var mustId = getBossCounterPityId(state);
    var choices = VK.Balance.drawKnightUpgrades(state.stacks, state.rng, joined, [], { mustIncludeId: mustId });
    if (!choices.length) {
      state.pendingLevels = 0;
      state.levelUpOpen = false;
      state.levelUpChoices = [];
      return;
    }
    markSeenUpgrades(state, choices);
    state.levelUpChoices = choices;
    state.rerollLeft = 1;
    state.levelUpOpen = true;
  }

  function rerollUpgrades(state) {
    var inf = !!(window.VK && VK.GM && VK.GM.isInfiniteReroll && VK.GM.isInfiniteReroll());
    if (!state || !state.levelUpOpen || (!inf && (state.rerollLeft || 0) <= 0)) return false;
    var joined = state.heroes.map(function (h) { return h.id; });
    var excludeIds = (state.levelUpChoices || []).map(function (u) { return u.id; });
    var mustId = getBossCounterPityId(state);
    var next = VK.Balance.drawKnightUpgrades(state.stacks, state.rng, joined, excludeIds, { mustIncludeId: mustId });
    if (!next || !next.length) return false;
    markSeenUpgrades(state, next);
    state.levelUpChoices = next;
    state.rerollLeft = inf ? Math.max(1, state.rerollLeft || 1) : 0;
    return true;
  }

  function pickUpgrade(state, upgradeId) {
    if (!state || !state.levelUpOpen) return false;
    var knight = state.heroes.find(function (h) { return h.role === "Tank"; });
    var chosen = state.levelUpChoices.find(function (u) { return u.id === upgradeId; });
    if (!knight || !chosen) return false;
    var st = state.stacks[chosen.id] || 0;
    state.stacks[chosen.id] = st + 1;
    chosen.apply(knight, state.stacks, state.heroes);
    state.upgradeLog.push({ level: state.playerLevel, id: chosen.id, stack: state.stacks[chosen.id] });
    state.vfxEvents.push({
      type: "floating_text",
      x: knight.baseX,
      y: headFloatY(knight, 12),
      text: chosen.label + "!",
      color: "#ffd94d",
      scale: 1.12
    });
    state.pendingLevels = Math.max(0, state.pendingLevels - 1);
    if (state.pendingLevels > 0) {
      openLevelUpModal(state);
    } else {
      state.levelUpOpen = false;
      state.levelUpChoices = [];
    }
    return true;
  }

  function gainXp(state, amount) {
    if (!amount) return;
    state.xp += amount;
    while (state.xp >= state.xpNeed) {
      state.xp -= state.xpNeed;
      state.playerLevel += 1;
      state.pendingLevels += 1;
      state.xpNeed = VK.Balance.nextXpNeed(state.xpNeed);
      state.stats.levelUps += 1;
      state.vfxEvents.push({
        type: "floating_text",
        x: state.heroes[0].baseX,
        y: state.heroes[0].baseY - 138,
        textKey: "level_up",
        text: tr("level_up"),
        color: "#ffd94d",
        scale: 1.08
      });
      if (state.autoUpgrade) {
        applyAutoUpgrade(state);
        state.pendingLevels = Math.max(0, state.pendingLevels - 1);
      }
    }
    if (!state.autoUpgrade && state.pendingLevels > 0 && !state.levelUpOpen && state.levelUpDelay <= 0) {
      state.levelUpDelay = 0.35; // matches v3.0 0.35s pending delay
    }
  }

  function applyAutoUpgrade(state) {
    var knight = state.heroes.find(function (h) { return h.role === "Tank"; });
    if (!knight) return;
    var pool = VK.Balance.KNIGHT_UPGRADES.filter(function (u) {
      return (state.stacks[u.id] || 0) < u.max;
    });
    if (!pool.length) return;
    var pick = state.upgradePicker
      ? state.upgradePicker(pool, state, knight)
      : pool[Math.floor(state.rng() * pool.length)];
    if (!pick) pick = pool[0];
    state.stacks[pick.id] = (state.stacks[pick.id] || 0) + 1;
    pick.apply(knight, state.stacks);
    state.upgradeLog.push({ level: state.playerLevel, id: pick.id, stack: state.stacks[pick.id] });
  }

  function spawnWave(state, waveIndex) {
    var level = state.level;
    var wave = level.waves[waveIndex];
    state.waveIndex = waveIndex;
    state.enemies = [];
    var meleeIdx = 0;
    var backIdx = 0;
    var frontSlots = [
      { x: 294, y: 748 },
      { x: 308, y: 794 },
      { x: 318, y: 718 }
    ];
    var backSlots = [
      { x: 392, y: 734 },
      { x: 422, y: 786 },
      { x: 416, y: 752 },
      { x: 438, y: 806 }
    ];

    wave.enemies.forEach(function (enemyKey) {
      var def = VK.Balance.ENEMY_DEFS[enemyKey];
      var slot;
      if (def.isBoss) {
        slot = level.bossSlot;
      } else if (def.role === "melee") {
        slot = frontSlots[meleeIdx++ % frontSlots.length];
      } else {
        slot = backSlots[backIdx++ % backSlots.length];
      }
      var m = VK.Balance.scaleMul(state.zoneIdx, state.killsInZone, 0);
      var hp = def.baseHp;
      var dmg = def.baseDmg;
      var xp = def.baseXp;
      var atkInt = def.atkInterval;

      if (!def.isBoss) {
        var hpMul = def.role === "ranged" ? 1.15 : (def.role === "aoe" ? 1.22 : 0.92);
        var dmgMul = def.role === "ranged" ? 1.18 : (def.role === "aoe" ? 1.42 : 1.30);
        hp = Math.round(def.baseHp * m * hpMul);
        dmg = Math.max(1, Math.round(def.baseDmg * (1 + state.zoneIdx * 0.09 + Math.max(0, state.zoneIdx - 5) * 0.11) * dmgMul));
        xp = Math.round(def.baseXp * (1.15 + state.zoneIdx * 0.42));
        atkInt = def.atkIntervalMin + state.rng() * (def.atkIntervalMax - def.atkIntervalMin);
      }

      var bossSkills = (level.bossSkills && level.bossSkills[enemyKey]) || null;
      var skillTimers = null;
      if (bossSkills) {
        skillTimers = {};
        bossSkills.forEach(function (sd) {
          skillTimers[sd.id] = sd.initialDelay;
        });
      }
      var enrageDef = (level.bossEnrage && level.bossEnrage[enemyKey]) || null;

      state.enemyCounter += 1;
      state.enemies.push({
        id: enemyKey + "_" + state.enemyCounter,
        defId: enemyKey,
        team: "enemy",
        role: def.role,
        dmgType: def.dmgType,
        name: def.name,
        nameKey: enemyKey,
        spriteKey: def.spriteKey,
        isBoss: !!def.isBoss,
        isMiniOgre: !!def.isMiniOgre,
        enraged: false,
        enrageDef: enrageDef,
        renderScale: def.renderScale,
        baseX: slot.x,
        baseY: slot.y,
        x: slot.x,
        y: slot.y,
        hp: hp,
        maxHp: hp,
        baseDmg: dmg,
        atk: dmg,
        xp: xp,
        def: 0,
        shots: 0,
        fightT: 0,
        ramp: def.ramp || 0,
        normalMult: def.normalMult || 1.0,
        control: def.control || null,
        baseAtkInterval: atkInt,
        atkInterval: atkInt,
        atkTimer: 0.6 + state.rng() * 0.6,
        critChance: def.critChance,
        skillDefs: bossSkills,
        skillTimers: skillTimers,
        alive: true,
        animState: "idle",
        animTimer: 0,
        animDuration: 0,
        animDirX: 0,
        animDirY: 0,
        hitFlash: 0,
        squash: 0,
        shakeX: 0,
        deathFade: 1.0,
        breathPhase: state.rng() * Math.PI * 2,
        lastAfterimage: 0
      });
    });

    state.vfxEvents.push({ type: "wave_banner", labelKey: wave.labelKey });
  }

  function rescueHero(state) {
    var level = state.level;
    var rescueId = level.rescueHeroId;
    if (state.cageRescued || !rescueId) return;
    state.cageRescued = true;
    var hasHero = state.heroes.some(function (h) { return h.id === rescueId; });
    if (!hasHero) {
      var unit = buildHeroUnit(level, rescueId, state.rng);
      unit.x = Math.min(level.canvasW - 60, state.cageWorldX - state.cameraX);
      unit.y = state.cageGroundY;
      state.heroes.push(unit);
    }
    state.vfxEvents.push({ type: "party_join", heroId: rescueId });
  }

  function living(list) {
    return list.filter(function (u) { return u.alive; });
  }

  function pickEnemyTarget(state) {
    var alive = living(state.enemies);
    if (!alive.length) return null;
    // Shortened Knight melee reach: must engage front-row melee mobs before reaching back-row ranged/AOE
    var frontMelee = alive.filter(function (e) { return e.isMiniOgre || e.role === "melee"; });
    var pool = frontMelee.length ? frontMelee : alive;
    pool.sort(function (a, b) {
      if (!!a.isMiniOgre !== !!b.isMiniOgre) return a.isMiniOgre ? -1 : 1;
      if (a.baseX !== b.baseX) return a.baseX - b.baseX;
      return a.hp - b.hp;
    });
    return pool[0];
  }

  function pickHeroTarget(state) {
    var alive = living(state.heroes);
    if (!alive.length) return null;
    var tank = alive.find(function (h) { return h.role === "Tank"; });
    if (tank) return tank;
    return alive[0];
  }

  function triggerAttackAnim(unit, target, duration) {
    var dx = target.baseX - unit.baseX;
    var dy = target.baseY - unit.baseY;
    var len = Math.hypot(dx, dy) || 1;
    unit.animState = "attack";
    unit.animTimer = 0;
    unit.animDuration = duration || 0.30;
    unit.animDirX = dx / len;
    unit.animDirY = dy / len;
  }

  function tryAutoBlock(knight, windupDur) {
    if (!knight || !knight.alive || knight.blockCd > 0 || knight.fearTimer > 0) return;
    knight.blockWin = Math.max(knight.blockWin || 0, (windupDur || 0.25) + 0.08);
    knight.blockCd = 3.4;
    knight.blockTimer = Math.max(knight.blockTimer || 0, BLOCK_POSE_DURATION);
  }

  function checkBossEnrage(state, boss) {
    if (!boss || !boss.alive || !boss.isBoss || boss.enraged || !boss.enrageDef) return;
    var ratio = boss.hp / Math.max(1, boss.maxHp);
    if (ratio <= boss.enrageDef.hpThreshold) {
      boss.enraged = true;
      boss.atkInterval = boss.baseAtkInterval * boss.enrageDef.atkIntervalMult;
      boss.atkTimer = Math.min(boss.atkTimer, boss.atkInterval);
      state.stats.enrageTriggered += 1;
      state.screenShake = Math.max(state.screenShake, 9.0);
      state.vfxEvents.push({
        type: "floating_text",
        x: boss.baseX,
        y: boss.baseY - 166,
        textKey: boss.enrageDef.labelKey,
        text: tr(boss.enrageDef.labelKey),
        color: "#ff4242",
        scale: 1.18
      });
      state.vfxEvents.push({
        type: "shockwave",
        x: boss.baseX,
        y: boss.baseY + 8,
        color: "#ff3b30",
        radius: 96,
        pebbles: 8
      });
    }
  }

  function applyIncomingDamage(state, attacker, target, raw, type, opts) {
    if (!target.alive) return 0;
    if (target.team === "hero" && window.VK && VK.GM && VK.GM.isGodMode && VK.GM.isGodMode()) return 0;
    opts = opts || {};
    var dmgType = type || "melee";
    var isCrit = !!attacker && !opts.noCrit && state.rng() < (attacker.critChance || VK.Balance.ENEMY_CRIT_CHANCE);
    if (isCrit) raw *= VK.Balance.ENEMY_CRIT_MULT;

    var isBlocked = false;
    var pierce = !!(attacker && attacker.isBoss && VK.Balance.ENEMY_DEFS[attacker.defId] && VK.Balance.ENEMY_DEFS[attacker.defId].pierceGuards && !opts.kind);
    var amt;
    if (target.role === "Tank") {
      if (!pierce && dmgType !== "aoe") {
        if (target.blockWin > 0 && target.fearTimer <= 0) {
          isBlocked = true;
          state.stats.autoBlocks += 1;
        } else if (state.rng() < (target.blockChance || 0) && target.fearTimer <= 0) {
          isBlocked = true;
          state.stats.passiveBlocks += 1;
        }
      }
      if (pierce) {
        var pArmMult = (window.VK && VK.Relics && VK.Relics.getArmorMult) ? VK.Relics.getArmorMult(target) : 1;
        amt = Math.max(1, Math.round(raw - (target.armor || 0) * pArmMult));
      } else {
        amt = VK.Balance.calcKnightIncoming(raw, target, dmgType, state.zoneIdx, isBlocked);
      }
    } else {
      amt = Math.max(1, Math.round(raw));
    }

    if (target.role === "Tank" && attacker && attacker.defId) state.lastHitEnemyDefId = attacker.defId;
    if (!pierce && (target.shield || 0) > 0) {
      var prevShield = target.shield;
      var abs = Math.min(prevShield, amt);
      target.shield -= abs;
      amt -= abs;
      if (target.shield <= 0 && window.VK && VK.Relics && VK.Relics.onShieldBreak) {
        VK.Relics.onShieldBreak(prevShield, state, target);
      }
    }
    target.hp = Math.max(0, target.hp - amt);
    target.hitFlash = isBlocked ? 0 : HIT_FLASH_DURATION;
    target.squash = isBlocked ? 0.08 : (isCrit ? 0.22 : 0.14);
    target.shakeX = (attacker && attacker.baseX < target.baseX ? 1 : -1) * (isBlocked ? 5 : (isCrit ? 9 : 6));

    if (isBlocked && target.role === "Tank") {
      target.blockTimer = BLOCK_POSE_DURATION;
      state.stats.blocks += 1;
      state.vfxEvents.push({ type: "block_spark", x: target.baseX + 26, y: target.baseY - 46 });
      if (window.VK && VK.Relics && VK.Relics.onBlock) VK.Relics.onBlock(target, attacker, amt, state);
    }

    if (isCrit || (attacker && attacker.isBoss)) {
      state.screenShake = Math.max(state.screenShake, isCrit ? 6.0 : 4.5);
    }

    state.vfxEvents.push({
      type: "floating_text",
      x: target.baseX + (state.rng() - 0.5) * 18,
      y: headFloatY(target, 0),
      textKey: isBlocked ? "block" : null,
      text: isBlocked ? tr("block") + " -" + amt : (isCrit ? amt + "!" : "-" + amt),
      dmg: amt,
      color: isBlocked ? "#ffe28a" : (isCrit ? "#ffd859" : "#ff7b7b"),
      scale: isCrit ? 1.28 : (isBlocked ? 1.04 : 1.0)
    });

    if (opts.kind === "boss_slam") {
      state.vfxEvents.push({ type: "shockwave", x: target.baseX, y: target.baseY - 8, color: "#ff9b45", radius: 66 });
    }

    if (target.hp <= 0) {
      target.alive = false;
      target.deathFade = 1.0;
      state.vfxEvents.push({ type: "death_burst", x: target.baseX, y: target.baseY - 36, isBoss: false });
    }
    return amt;
  }

  function applyDamage(state, attacker, target, mult, kind, opts) {
    if (!target.alive) return 0;
    opts = opts || {};

    if (target.team === "hero") {
      return applyIncomingDamage(state, attacker, target, attacker.atk * (mult || 1.0), opts.dmgType || "melee", opts);
    }

    // v4.23: opts.forceCrit (Deadeye guaranteed crit) / opts.fixedDmg (Piercing 60% / Venom burst)
    var isCrit = opts.fixedDmg != null ? false : (!!opts.forceCrit || state.rng() < (attacker.critChance || 0));
    var amt = opts.fixedDmg != null ? opts.fixedDmg : attacker.atk * (0.90 + state.rng() * 0.22) * (mult || 1.0);
    if (isCrit) amt *= VK.Balance.KNIGHT_CRIT_MULT;
    if (target.isBoss && attacker.role === "Tank") amt *= VK.Balance.KNIGHT_BOSS_MULT;
    var dmg = Math.max(1, Math.round(amt));

    target.hp = Math.max(0, target.hp - dmg);
    target.hitFlash = HIT_FLASH_DURATION;
    target.squash = isCrit ? 0.22 : 0.14;
    target.shakeX = (attacker.baseX < target.baseX ? 1 : -1) * (isCrit ? 9 : 6);

    if (isCrit) state.screenShake = Math.max(state.screenShake, 5.5);

    state.vfxEvents.push({
      type: "floating_text",
      x: target.baseX + (state.rng() - 0.5) * 18,
      y: target.baseY - (target.isBoss ? 156 : 92),
      text: isCrit ? dmg + "!" : "-" + dmg,
      dmg: dmg,
      color: opts.textColor || (isCrit ? "#ffd859" : "#fff1cf"),
      scale: isCrit ? 1.28 : 1.0
    });

    if (kind === "slash") {
      state.vfxEvents.push({
        type: "slash_arc",
        x: target.baseX - 18,
        y: target.baseY - 56,
        color: isCrit ? "#ffe37d" : "#eef6ff",
        heavy: !!isCrit,
        dir: 1
      });
    }

    // Check low-HP Enrage trigger on Ogre King
    if (target.isBoss && target.hp > 0) {
      checkBossEnrage(state, target);
    }

    if (target.hp <= 0) {
      target.alive = false;
      target.deathFade = 1.0;
      state.killsInZone += 1;
      if (target.isMiniOgre) state.stats.miniOgresKilled += 1;
      gainXp(state, target.xp || 0);
      state.vfxEvents.push({ type: "death_burst", x: target.baseX, y: target.baseY - (target.isBoss ? 64 : 36), isBoss: !!target.isBoss });

      if (!target.isBoss && target.role === "aoe") {
        state.stats.deathBlasts += 1;
        state.screenShake = Math.max(state.screenShake, 7.0);
        state.vfxEvents.push({
          type: "floating_text",
          x: target.baseX,
          y: target.baseY - 118,
          textKey: "death_blast",
          text: tr("death_blast"),
          color: "#ff8a7a",
          scale: 1.06
        });
        living(state.heroes).forEach(function (h) {
          var multBlast = h.role === "Tank"
            ? VK.Balance.AOE_DEATH_BLAST_KNIGHT
            : VK.Balance.AOE_DEATH_BLAST_COMPANION;
          applyIncomingDamage(state, target, h, target.atk * multBlast, "aoe", { noCrit: true });
        });
      }
    }
    // v4.23: Sylva relic hooks (Piercing Crits / Deadeye Rhythm / Venom Burst)
    if (kind === "arrow" && attacker && attacker.id === "sylva" && window.VK && VK.Relics && VK.Relics.onSylvaArrowHit) {
      VK.Relics.onSylvaArrowHit(state, attacker, target, dmg, isCrit, opts.plan || null);
    }
    return dmg;
  }

  function applyHeal(state, caster, target, amount) {
    if (!target.alive) return 0;
    var actual = Math.min(target.maxHp - target.hp, Math.round(amount));
    target.hp += actual;
    // v4.22: wire the existing Overflow Aegis hook (was never called)
    if (amount > actual && window.VK && VK.Relics && VK.Relics.onOverheal) {
      VK.Relics.onOverheal(target, Math.round(amount) - actual, state);
    }
    state.vfxEvents.push({ type: "heal_ring", x: target.baseX, y: target.baseY - 12, color: "#8ef5a8" });
    state.vfxEvents.push({ type: "floating_text", x: target.baseX, y: headFloatY(target, 0), text: "+" + Math.max(actual, Math.round(amount)), color: "#8ef5a8", scale: 1.05 });
    return actual;
  }

  function updateUnitAnim(unit, dt, state) {
    unit.breathPhase += dt * (unit.isBoss ? (unit.enraged ? 4.8 : 2.4) : 3.2);
    if (unit.hitFlash > 0) unit.hitFlash = Math.max(0, unit.hitFlash - dt);
    if (unit.blockTimer > 0) unit.blockTimer = Math.max(0, unit.blockTimer - dt);
    if (unit.blockWin > 0) unit.blockWin = Math.max(0, unit.blockWin - dt);
    if (unit.blockCd > 0) unit.blockCd = Math.max(0, unit.blockCd - dt);
    if (unit.skillPoseTimer > 0) unit.skillPoseTimer = Math.max(0, unit.skillPoseTimer - dt);
    if (unit.webTimer > 0) unit.webTimer = Math.max(0, unit.webTimer - dt);
    if (unit.dispelT > 0) unit.dispelT = Math.max(0, unit.dispelT - dt);
    if (unit.pomT > 0) unit.pomT = Math.max(0, unit.pomT - dt);
    if (unit.shieldT > 0) unit.shieldT = Math.max(0, unit.shieldT - dt);
    if (unit.alive && unit.poisonDotTimer > 0) {
      unit.poisonDotTimer = Math.max(0, unit.poisonDotTimer - dt);
      if (!(unit.team === "hero" && window.VK && VK.GM && VK.GM.isGodMode && VK.GM.isGodMode())) {
        unit.hp = Math.max(0, unit.hp - (unit.poisonDotDps || 2) * dt);
      }
      if (unit.hp <= 0) { unit.alive = false; unit.deathFade = 1.0; }
    }
    if (unit.stunTimer > 0) unit.stunTimer = Math.max(0, unit.stunTimer - dt);
    if (unit.fearTimer > 0) unit.fearTimer = Math.max(0, unit.fearTimer - dt);
    if (unit.squash > 0) unit.squash = Math.max(0, unit.squash - dt * 1.4);
    unit.shakeX *= Math.pow(0.001, dt);
    if (Math.abs(unit.shakeX) < 0.1) unit.shakeX = 0;

    if (!unit.alive) {
      // v4.22: Boss corpse fades over the 1.35s dissolve; mobs keep the fast fade
      unit.deathFade = Math.max(0, unit.deathFade - (unit.isBoss ? dt / 1.35 : dt * 1.25));
      return;
    }

    if (state.phase === "RESCUE" && unit.id === state.level.rescueHeroId) {
      unit.x += (unit.baseX - unit.x) * Math.min(1, dt * 3.5);
      unit.y += (unit.baseY - unit.y) * Math.min(1, dt * 3.5);
      return;
    }

    if (unit.animState === "attack") {
      unit.animTimer += dt;
      var t = Math.min(1, unit.animTimer / Math.max(0.01, unit.animDuration));
      var lungeDist = unit.defId === "mob_scarecrow" ? 0
        : (unit.defId === "mob_cow" ? 18
        : (unit.role === "Tank" ? 24
        : (unit.isBoss ? 22 : (unit.isMiniOgre ? 16 : 12))));
      var offset = 0;
      if (lungeDist > 0) {
        if (t < 0.25) offset = -(t / 0.25) * 10;
        else if (t < 0.55) {
          var lt = (t - 0.25) / 0.30;
          offset = -10 + lt * (lungeDist + 10);
          if (unit.animTimer - unit.lastAfterimage > 0.045) {
            unit.lastAfterimage = unit.animTimer;
            state.vfxEvents.push({ type: "afterimage", spriteKey: unit.spriteKey, isAtk: true, x: unit.x, y: unit.y, renderScale: unit.renderScale });
          }
        } else {
          offset = lungeDist * (1 - (t - 0.55) / 0.45);
        }
      }
      unit.x = unit.baseX + unit.animDirX * offset;
      unit.y = unit.baseY + unit.animDirY * offset;
      if (t >= 1) {
        unit.animState = "idle";
        unit.x = unit.baseX;
        unit.y = unit.baseY;
      }
    } else {
      unit.x = unit.baseX;
      unit.y = unit.baseY;
    }
  }

  function step(state, dt) {
    if (state.paused || state.levelUpOpen || state.levelUpPending) return;
    dt = Math.min(0.05, dt);
    if (!state.autoUpgrade && state.pendingLevels > 0 && state.phase !== "VICTORY" && state.phase !== "DEFEAT") {
      if (state.levelUpDelay > 0) {
        state.levelUpDelay = Math.max(0, state.levelUpDelay - dt);
      }
      if (state.levelUpDelay <= 0) {
        openLevelUpModal(state);
        return;
      }
    }
    state.elapsed += dt;

    state.heroes.forEach(function (h) { updateUnitAnim(h, dt, state); });
    state.enemies.forEach(function (e) { updateUnitAnim(e, dt, state); });

    if (state.phase === "VICTORY" || state.phase === "DEFEAT") return;

    stepSporeClouds(state, dt);

    var level = state.level;
    if (state.phase === "MARCHING") {
      var targetStop = level.waves[state.waveIndex].stopX;
      state.cameraX = Math.min(targetStop, state.cameraX + level.marchSpeed * dt);
      if (state.cameraX >= targetStop - 0.5) {
        state.cameraX = targetStop;
        state.phase = "COMBAT";
        spawnWave(state, state.waveIndex);
      }
      return;
    }

    if (state.phase === "RESCUE") {
      state.rescueTimer += dt;
      if (state.rescueTimer >= (level.rescueDuration || 2.8)) {
        state.phase = "VICTORY";
        state.victory = true;
        state.vfxEvents.push({ type: "wave_banner", labelKey: "victory" });
      }
      return;
    }

    var aliveHeroes = living(state.heroes);
    var aliveEnemies = living(state.enemies);

    if (!aliveHeroes.length) {
      state.defeat = true;
      state.phase = "DEFEAT";
      state.vfxEvents.push({ type: "wave_banner", labelKey: "defeat" });
      return;
    }

    // Wave / Boss victory check: when Boss dies, clear remaining Mini Ogres cleanly
    var aliveRealBoss = aliveEnemies.some(function (e) { return e.isBoss; });
    if (!aliveEnemies.length || (level.waves[state.waveIndex].isBoss && !aliveRealBoss)) {
      if (level.waves[state.waveIndex].isBoss && !aliveRealBoss) {
        // v4.22 Boss defeat dissolve (~1.35s) before rescue/chest; normal kill & GM kill-all both land here
        if (state.bossDeathTimer == null) {
          state.bossDeathTimer = 1.35;
          var deadBoss = state.enemies.find(function (e) { return e.isBoss; });
          if (deadBoss) {
            deadBoss.deathFade = Math.max(deadBoss.deathFade, 0.98);
            deadBoss.hitFlash = HIT_FLASH_DURATION;
            state.screenShake = Math.max(state.screenShake, 9.0);
            state.vfxEvents.push({ type: "boss_dissolve", x: deadBoss.baseX, y: deadBoss.baseY, w: 140, h: 190, duration: 1.35 });
          }
          aliveEnemies.forEach(function (m) {
            m.alive = false;
            m.deathFade = 0;
            state.vfxEvents.push({ type: "death_burst", x: m.baseX, y: m.baseY - 28, isBoss: false });
          });
          return;
        }
        if (state.bossDeathTimer > 0) {
          state.bossDeathTimer -= dt;
          var dyingBoss = state.enemies.find(function (e) { return e.isBoss; });
          if (dyingBoss) {
            dyingBoss.shakeX = Math.sin(state.elapsed * 55) * 4 * Math.max(0, state.bossDeathTimer / 1.35);
            if (state.bossDeathTimer > 1.12) dyingBoss.hitFlash = HIT_FLASH_DURATION;
          }
          if (state.bossDeathTimer > 0) return;
        }
      }
      if (state.waveIndex < level.waves.length - 1) {
        state.waveClearTimer += dt;
        if (state.waveClearTimer >= 0.85) {
          state.waveClearTimer = 0;
          state.waveIndex += 1;
          state.enemies = [];
          state.phase = "MARCHING";
        }
      } else {
        rescueHero(state);
        state.phase = "RESCUE";
        state.rescueTimer = 0;
      }
      return;
    }

    // v4.14: Aria Passive Dispel ticks even when Aria herself is webbed / stunned / feared
    var ariaUnit = aliveHeroes.find(function (h) { return h.id === "aria"; });
    if (ariaUnit && VK.Skills) {
      if (VK.Skills.tickAriaPassiveDispel) VK.Skills.tickAriaPassiveDispel(state, ariaUnit, aliveHeroes, dt);
      if (VK.Skills.tickAriaRenew) VK.Skills.tickAriaRenew(state, ariaUnit, aliveHeroes, dt);
    }

    aliveHeroes.forEach(function (hero) {
      if (hero.stunTimer > 0 || hero.fearTimer > 0 || hero.webTimer > 0) return;
      hero.atkTimer -= dt;
      if (hero.atkTimer <= 0) {
        hero.atkTimer = hero.atkInterval;
        if (VK.Skills && VK.Skills.tryCastHeroSkill(state, hero, aliveHeroes)) {
          return;
        }
        var target = pickEnemyTarget(state);
        if (!target) return;
        triggerAttackAnim(hero, target, 0.24);
        if (hero.id === "sylva") {
          var plan = (window.VK && VK.Relics && VK.Relics.sylvaArrowPlan) ? VK.Relics.sylvaArrowPlan(hero) : null;
          state.vfxEvents.push({ type: "projectile", style: (plan && plan.forceCrit) ? "arrow_gold" : "arrow", sx: hero.baseX + 26, sy: hero.baseY - 66, tx: target.baseX - 8, ty: target.baseY - (target.isBoss ? 84 : 52) });
          applyDamage(state, hero, target, 1.0, "arrow", { forceCrit: !!(plan && plan.forceCrit), plan: plan });
        } else {
          applyDamage(state, hero, target, 1.0, "slash");
        }
      }
    });

    aliveEnemies.forEach(function (enemy) {
      if (enemy.isBoss) {
        enemy.fightT += dt;
        enemy.atk = enemy.baseDmg * (1 + (enemy.ramp || 0) * enemy.fightT);
        if (enemy.skillTimers) {
          Object.keys(enemy.skillTimers).forEach(function (sid) {
            if (enemy.skillTimers[sid] > 0) enemy.skillTimers[sid] = Math.max(0, enemy.skillTimers[sid] - dt);
          });
        }
      }

      if (enemy.role === "melee" && enemy.atkTimer <= 0.25 && enemy.atkTimer > 0) {
        var knightUnit = aliveHeroes.find(function (h) { return h.role === "Tank"; });
        if (knightUnit) tryAutoBlock(knightUnit, enemy.atkTimer);
      }

      enemy.atkTimer -= dt;
      if (enemy.atkTimer <= 0) {
        enemy.atkTimer = enemy.atkInterval;
        var heroTarget = pickHeroTarget(state);
        if (!heroTarget) return;
        triggerAttackAnim(enemy, heroTarget, enemy.isBoss ? (enemy.enraged ? 0.28 : 0.44) : 0.34);

        if (enemy.isBoss && VK.Skills && VK.Skills.tryCastBossSkill(state, enemy, aliveHeroes)) {
          return;
        }

        if (enemy.defId === "mob_cow") {
          state.vfxEvents.push({ type: "dust_puff", x: enemy.baseX - 18, y: enemy.baseY + 2, count: 5 });
          applyIncomingDamage(state, enemy, heroTarget, enemy.atk, "melee");
        } else if (enemy.defId === "mob_scarecrow") {
          enemy.shots += 1;
          var shotRamp = Math.min(1.8, 1 + 0.03 * enemy.shots);
          state.vfxEvents.push({
            type: "projectile",
            style: "curse_orb",
            sx: enemy.baseX - 36,
            sy: enemy.baseY - 40,
            tx: heroTarget.baseX + 8,
            ty: heroTarget.baseY - 44
          });
          applyIncomingDamage(state, enemy, heroTarget, enemy.atk * shotRamp, "ranged");
        } else if (enemy.defId === "mob_rooster") {
          enemy.shots += 1;
          var aoeRamp = 1 + Math.min(2.2, enemy.shots * 0.08);
          var rawAoe = enemy.atk * 1.38 * aoeRamp * (0.90 + state.rng() * 0.20);
          var rScale = enemy.renderScale || 1.48;
          // Exact beak anchor measured on mob_rooster_atk.png (anchor 28,50 -> beak 14.0,19.6)
          var beakDx = -14.0 * rScale;
          var beakDy = -30.4 * rScale - 10;
          state.vfxEvents.push({
            type: "rooster_screech",
            x: Math.round(enemy.x + beakDx),
            y: Math.round(enemy.y + beakDy)
          });
          if (enemy.control && state.rng() < enemy.control.ch) {
            state.stats.roosterStuns += 1;
            state.vfxEvents.push({
              type: "floating_text",
              x: enemy.baseX - 12,
              y: enemy.baseY - 84,
              textKey: "screech",
              text: tr("screech"),
              color: "#ffd966",
              scale: 1.05
            });
            aliveHeroes.forEach(function (h) {
              h.stunTimer = Math.max(h.stunTimer || 0, enemy.control.dur);
            });
          }
          applyIncomingDamage(state, enemy, heroTarget, rawAoe, "aoe");
        } else if (enemy.defId === "mob_treant") {
          state.vfxEvents.push({ type: "dust_puff", x: enemy.baseX - 20, y: enemy.baseY + 4, count: 6 });
          applyIncomingDamage(state, enemy, heroTarget, enemy.atk, "melee");
        } else if (enemy.defId === "mob_web_spider") {
          state.vfxEvents.push({
            type: "projectile",
            style: "web_orb",
            sx: enemy.baseX - 30,
            sy: enemy.baseY - 26,
            tx: heroTarget.baseX + 8,
            ty: heroTarget.baseY - 40
          });
          if (enemy.control && state.rng() < enemy.control.ch) {
            heroTarget.webTimer = Math.max(heroTarget.webTimer || 0, enemy.control.dur || 1.4);
            state.vfxEvents.push({
              type: "floating_text",
              x: heroTarget.baseX,
              y: headFloatY(heroTarget, 4),
              textKey: "webbed",
              text: tr("webbed"),
              color: "#e8f0fa",
              scale: 0.96
            });
          }
          applyIncomingDamage(state, enemy, heroTarget, enemy.atk, "ranged");
        } else if (enemy.defId === "mob_spore_shroomie") {
          if (!state.sporeClouds) state.sporeClouds = [];
          var cloud = {
            id: "spore_" + (++state.enemyCounter),
            x: enemy.baseX - 24,
            y: enemy.baseY - 26,
            vx: -112,
            radius: 34,
            dmg: enemy.atk,
            attacker: enemy,
            hitIds: {},
            life: 0,
            maxLife: 5.5
          };
          state.sporeClouds.push(cloud);
          state.vfxEvents.push({ type: "spore_cloud", id: cloud.id, x: cloud.x, y: cloud.y, vx: cloud.vx, maxLife: cloud.maxLife });
        } else if (enemy.isMiniOgre) {
          applyIncomingDamage(state, enemy, heroTarget, enemy.atk, "melee");
        } else if (enemy.defId === "boss_spider_queen") {
          enemy.skillPose = "webshot";
          enemy.skillPoseTimer = 0.55;
          state.vfxEvents.push({
            type: "projectile",
            style: "web_orb",
            sx: enemy.baseX - 38,
            sy: enemy.baseY - 48,
            tx: heroTarget.baseX + 10,
            ty: heroTarget.baseY - 44
          });
          var rawSq = enemy.atk * (enemy.normalMult || 1.0) * (0.90 + state.rng() * 0.22);
          applyIncomingDamage(state, enemy, heroTarget, rawSq, "ranged");
        } else if (enemy.isBoss) {
          var rawBoss = enemy.atk * (enemy.normalMult || 1.42) * (0.90 + state.rng() * 0.22);
          applyIncomingDamage(state, enemy, heroTarget, rawBoss, "melee", { kind: "boss_slam" });
        }
      }
    });
  }

  function stepSporeClouds(state, dt) {
    if (!state.sporeClouds || !state.sporeClouds.length) return;
    var aliveHeroes = living(state.heroes);
    state.sporeClouds.forEach(function (cl) {
      cl.life += dt;
      cl.x += cl.vx * dt;
      aliveHeroes.forEach(function (h) {
        if (cl.hitIds[h.id]) return;
        if (Math.abs(cl.x - h.baseX) <= cl.radius + 14) {
          cl.hitIds[h.id] = true;
          h.poisonDotTimer = Math.max(h.poisonDotTimer || 0, 2.2);
          h.poisonDotDps = Math.max(h.poisonDotDps || 0, 2);
          applyIncomingDamage(state, cl.attacker, h, cl.dmg, "aoe");
        }
      });
    });
    state.sporeClouds = state.sporeClouds.filter(function (cl) {
      return cl.x > -80 && cl.life < cl.maxLife;
    });
  }

  function getActiveFocusEnemy(state) {
    var alive = living(state.enemies);
    if (!alive.length) return state.enemies[0] || null;
    return alive.find(function (e) { return e.isBoss; }) || alive[0];
  }

  return {
    HIT_FLASH_DURATION: HIT_FLASH_DURATION,
    BLOCK_POSE_DURATION: BLOCK_POSE_DURATION,
    createState: createState,
    rescueHero: rescueHero,
    step: step,
    triggerAttackAnim: triggerAttackAnim,
    applyDamage: applyDamage,
    applyIncomingDamage: applyIncomingDamage,
    applyHeal: applyHeal,
    openLevelUpModal: openLevelUpModal,
    pickUpgrade: pickUpgrade,
    rerollUpgrades: rerollUpgrades,
    killAllEnemies: function (state) {
      if (!state || !state.enemies) return;
      state.enemies.forEach(function (e) {
        if (e.alive) {
          e.hp = 0;
          e.alive = false;
          e.deathFade = e.isBoss ? 1.0 : 0.05; // v4.22: boss still plays the dissolve
          state.vfxEvents.push({ type: "death_burst", x: e.baseX, y: e.baseY - (e.isBoss ? 64 : 32), isBoss: !!e.isBoss });
        }
      });
    },
    getActiveFocusEnemy: getActiveFocusEnemy
  };
})();
