/* VK.Skills - Hero & Boss skills (v4.10: Aria full kit + Ogre King + Spider Queen) */
window.VK = window.VK || {};

VK.Skills = (function () {
  "use strict";

  function tr(key) {
    return window.VK && VK.I18N ? VK.I18N.t(key) : key;
  }

  function tryCastHeroSkill(state, hero, aliveHeroes) {
    if (hero.id === "aria") {
      // Note: Dispel is now a PASSIVE skill (tickAriaPassiveDispel), runs even while Aria is CC'd!
      // 1. Prayer of Mending: group heal every 6s
      if ((hero.pom || 0) > 0 && (hero.pomT || 0) <= 0) {
        hero.pomT = 6.0;
        VK.Combat.triggerAttackAnim(hero, hero, 0.32);
        state.vfxEvents.push({ type: "pom_wave", x: hero.baseX, y: hero.baseY - 12 });
        aliveHeroes.forEach(function (h) {
          VK.Combat.applyHeal(state, hero, h, hero.pom);
        });
        return true;
      }
      // 3. Power Word: Shield on lowest HP% hero
      if ((hero.shieldAmt || 0) > 0 && (hero.shieldT || 0) <= 0) {
        hero.shieldT = 5.5;
        var sTarget = aliveHeroes.slice().sort(function (a, b) { return (a.hp / a.maxHp) - (b.hp / b.maxHp); })[0];
        if (sTarget) {
          sTarget.shield = Math.max(sTarget.shield || 0, Math.round(hero.shieldAmt));
          state.vfxEvents.push({ type: "shield_cast", x: sTarget.baseX, y: sTarget.baseY - 12 });
          return true;
        }
      }
      // 4. Single-target Heal on lowest HP% hero
      var wounded = aliveHeroes.slice().sort(function (a, b) {
        return (a.hp / a.maxHp) - (b.hp / b.maxHp);
      })[0];
      if (!wounded || wounded.hp >= wounded.maxHp) return false;
      VK.Combat.triggerAttackAnim(hero, wounded, 0.34);
      state.vfxEvents.push({ type: "projectile", style: "holy_orb", sx: hero.baseX + 22, sy: hero.baseY - 78, tx: wounded.baseX, ty: wounded.baseY - 52 });
      VK.Combat.applyHeal(state, hero, wounded, hero.heal || 55);
      return true;
    }
    return false;
  }

  /* Ogre King Skill 1: Club Slam — 1.20x AoE + stun whole party 2.0s */
  function castBossClubSlam(state, boss, aliveHeroes, skillDef) {
    var stunDur = (skillDef && skillDef.stunDuration) || 2.0;
    var dmgMult = (skillDef && skillDef.dmgMult) || 1.20;
    state.stats.clubSlamCount += 1;
    state.screenShake = 10.0;

    state.vfxEvents.push({
      type: "shockwave",
      x: boss.baseX - 42,
      y: boss.baseY + 26,
      color: "#ffb37a",
      radius: 112,
      pebbles: 12
    });
    state.vfxEvents.push({
      type: "floating_text",
      x: boss.baseX - 18,
      y: boss.baseY - 148,
      textKey: "club_slam",
      text: tr("club_slam"),
      color: "#ffb37a",
      scale: 1.08
    });

    aliveHeroes.forEach(function (h) {
      h.stunTimer = Math.max(h.stunTimer || 0, stunDur);
      state.vfxEvents.push({
        type: "floating_text",
        x: h.baseX,
        y: h.baseY - 118,
        textKey: "stun_dur",
        text: tr("stun_dur"),
        color: "#ffe37d",
        scale: 1.02
      });
      var raw = boss.atk * dmgMult * (h.team === "hero" && h.role !== "Tank" ? 0.65 : 1.0);
      VK.Combat.applyIncomingDamage(state, boss, h, raw, "aoe", { noCrit: true, kind: "boss_slam" });
    });
  }

  /* Ogre King Skill 2: Roar Summon — summons 2 real, killable Mini Ogres */
  function castBossSummonMiniOgres(state, boss, aliveHeroes, skillDef) {
    var dmgMult = (skillDef && skillDef.dmgMult) || 0.70;
    var count = (skillDef && skillDef.summonCount) || 2;
    var summonKey = (skillDef && skillDef.summonKey) || "mob_mini_ogre";
    var def = VK.Balance.ENEMY_DEFS[summonKey];
    if (!def) return;

    state.stats.summonRoarCount += 1;
    state.screenShake = 8.0;

    state.vfxEvents.push({ type: "fear_roar", x: boss.baseX - 12, y: boss.baseY - 62 });
    state.vfxEvents.push({ type: "floating_text", x: boss.baseX - 12, y: boss.baseY - 152, textKey: "summon_roar", text: tr("summon_roar"), color: "#ff9d5c", scale: 1.08 });

    aliveHeroes.forEach(function (h) {
      var raw = boss.atk * dmgMult * (h.team === "hero" && h.role !== "Tank" ? 0.65 : 1.0);
      VK.Combat.applyIncomingDamage(state, boss, h, raw, "aoe", { noCrit: true, kind: "summon_roar" });
    });

    var aliveMinis = state.enemies.filter(function (e) { return e.alive && e.isMiniOgre; }).length;
    var toSpawn = Math.max(0, Math.min(count, 2 - aliveMinis));
    var offsets = (skillDef && skillDef.summonOffsets) || [{ x: -78, y: 24 }, { x: -58, y: -20 }];

    for (var i = 0; i < toSpawn; i++) {
      var off = offsets[(aliveMinis + i) % offsets.length];
      state.enemyCounter += 1;
      state.stats.miniOgresSummoned += 1;
      var sx = boss.baseX + off.x;
      var sy = boss.baseY + off.y;
      var atkInt = def.atkIntervalMin + state.rng() * (def.atkIntervalMax - def.atkIntervalMin);
      state.enemies.push({
        id: summonKey + "_" + state.enemyCounter,
        defId: summonKey, team: "enemy", role: def.role, dmgType: def.dmgType, name: def.name, nameKey: summonKey,
        spriteKey: def.spriteKey, isBoss: false, isMiniOgre: true, renderScale: def.renderScale,
        baseX: sx, baseY: sy, x: sx, y: sy, hp: def.baseHp, maxHp: def.baseHp, baseDmg: def.baseDmg, atk: def.baseDmg,
        xp: def.baseXp, def: 0, shots: 0, fightT: 0, ramp: 0, normalMult: 1.0, control: null,
        atkInterval: atkInt, atkTimer: 0.75 + state.rng() * 0.45, critChance: def.critChance,
        alive: true, animState: "idle", animTimer: 0, animDuration: 0, animDirX: 0, animDirY: 0,
        hitFlash: 0, squash: 0, shakeX: 0, deathFade: 1.0, breathPhase: state.rng() * Math.PI * 2, lastAfterimage: 0
      });
      state.vfxEvents.push({ type: "dust_puff", x: sx, y: sy + 6, count: 6 });
    }
  }

  /* Spider Queen Skill 1: Sky Web — hands on ground, thick white beam -> canopy net for exact webDuration (2.0s) */
  function castBossSkyWeb(state, boss, aliveHeroes, skillDef) {
    var dmgMult = (skillDef && skillDef.dmgMult) || 0.80;
    var webDur = (skillDef && skillDef.webDuration) || 3.0;
    boss.skillPose = "skyweb";
    boss.skillPoseTimer = 1.05;
    state.screenShake = 6.0;
    state.stats.skyWebCount = (state.stats.skyWebCount || 0) + 1;
    state.vfxEvents.push({ type: "floating_text", x: boss.baseX, y: boss.baseY - 210, textKey: "sky_web", text: tr("sky_web"), color: "#e8f0fa", scale: 1.08 });
    state.vfxEvents.push({ type: "sky_web_canopy", sx: boss.baseX + 8, sy: boss.baseY - 118, tx: 142, ty: 786, duration: webDur });
    aliveHeroes.forEach(function (h) {
      h.webTimer = Math.max(h.webTimer || 0, webDur);
      state.vfxEvents.push({ type: "floating_text", x: h.baseX, y: h.baseY - 156, textKey: "webbed", text: tr("webbed"), color: "#e8f0fa", scale: 0.96 });
      var raw = boss.atk * dmgMult * (h.role !== "Tank" ? 0.65 : 1.0);
      VK.Combat.applyIncomingDamage(state, boss, h, raw, "aoe", { noCrit: true, kind: "sky_web" });
    });
  }

  /* Spider Queen Skill 2: Venom Flood — 1s mouth fountain spray -> large ground poison pool for exact dotDuration (5.0s) */
  function castBossVenomFlood(state, boss, aliveHeroes, skillDef) {
    var dmgMult = (skillDef && skillDef.dmgMult) || 1.05;
    var dotDur = Math.max((skillDef && skillDef.dotDuration) || 5.0, 7.0);
    boss.skillPose = "venom";
    boss.skillPoseTimer = 1.0;
    state.screenShake = 7.0;
    state.stats.venomFloodCount = (state.stats.venomFloodCount || 0) + 1;
    state.vfxEvents.push({ type: "floating_text", x: boss.baseX, y: boss.baseY - 186, textKey: "venom_flood", text: tr("venom_flood"), color: "#a3e635", scale: 1.08 });
    state.vfxEvents.push({ type: "venom_pool", sx: boss.baseX - 36, sy: boss.baseY - 78, tx: 142, ty: 788, sprayDuration: 1.0, poolDuration: dotDur });
    aliveHeroes.forEach(function (h) {
      h.poisonDotTimer = Math.max(h.poisonDotTimer || 0, dotDur);
      // Same total DoT dmg spread over extended 7.0s undulating puddle so Boss difficulty stays untouched
      var baseTotal = boss.atk * (h.role === "Tank" ? 0.14 : 0.07) * 5.0;
      h.poisonDotDps = Math.max(h.poisonDotDps || 0, Math.max(1, Math.round(baseTotal / dotDur)));
      var raw = boss.atk * dmgMult * (h.role !== "Tank" ? 0.65 : 1.0);
      VK.Combat.applyIncomingDamage(state, boss, h, raw, "aoe", { noCrit: true, kind: "venom_flood" });
    });
  }

  function tryCastBossSkill(state, boss, aliveHeroes) {
    if (!boss.isBoss || !boss.skillTimers || !boss.skillDefs) return false;
    for (var i = 0; i < boss.skillDefs.length; i++) {
      var def = boss.skillDefs[i];
      if (boss.skillTimers[def.id] <= 0) {
        boss.skillTimers[def.id] = def.cooldown;
        if (def.id === "club_slam") { castBossClubSlam(state, boss, aliveHeroes, def); return true; }
        if (def.id === "summon_mini_ogres") { castBossSummonMiniOgres(state, boss, aliveHeroes, def); return true; }
        if (def.id === "sky_web") { castBossSkyWeb(state, boss, aliveHeroes, def); return true; }
        if (def.id === "venom_flood") { castBossVenomFlood(state, boss, aliveHeroes, def); return true; }
      }
    }
    return false;
  }

  /* v4.17 Passive Dispel: web waits for Sky Web animation to finish (1.15s), other CC 0.5s EVEN if Aria herself is webbed/stunned/feared (CD 6.0s) */
  function tickAriaPassiveDispel(state, aria, aliveHeroes, dt) {
    if (!aria || !aria.alive) return false;
    var hasWeb = aliveHeroes.some(function (h) { return h.webTimer > 0; });
    var hasCc = aliveHeroes.some(function (h) {
      return h.webTimer > 0 || h.stunTimer > 0 || h.fearTimer > 0;
    });
    if (!hasCc || (aria.dispelT || 0) > 0) {
      aria.dispelDelay = 0;
      return false;
    }
    if ((aria.dispelDelay || 0) <= 0) {
      /* v4.17: web dispel waits for full Sky Web animation (vfx stages A-D, net fully open at 1.15s); other CC keeps 0.5s */
      aria.dispelDelay = hasWeb ? 1.15 : 0.5;
      return false;
    }
    aria.dispelDelay -= dt;
    if (aria.dispelDelay <= 0) {
      aria.dispelDelay = 0;
      aria.dispelT = 6.0;
      var cleared = false;
      aliveHeroes.forEach(function (h) {
        if (h.webTimer > 0 || h.stunTimer > 0 || h.fearTimer > 0) {
          h.webTimer = 0;
          h.stunTimer = 0;
          h.fearTimer = 0;
          cleared = true;
        }
      });
      if (cleared) {
        state.vfxEvents.push({ type: "clear_web_canopy" });
        state.vfxEvents.push({ type: "dispel_wave", x: aria.baseX, y: aria.baseY - 46 });
        state.vfxEvents.push({ type: "floating_text", x: Math.max(96, aria.baseX + 38), y: aria.baseY - 156, textKey: "dispel", text: tr("dispel"), color: "#fff3b0", scale: 1.12 });
        if (window.VK && VK.Relics && VK.Relics.onDispelSuccess) VK.Relics.onDispelSuccess(state);
        return true;
      }
    }
    return false;
  }

  /* v4.17 Aria Renew: heals the alive party member with the LOWEST hp/maxHp (including Aria herself) every 1.0s */
  function tickAriaRenew(state, aria, aliveHeroes, dt) {
    if (!aria || !aria.alive || !((aria.renew || 0) > 0)) return false;
    aria.renewAccum = (aria.renewAccum || 0) + dt;
    if (aria.renewAccum < 1.0) return false;
    aria.renewAccum -= 1.0;
    var target = aliveHeroes.slice().sort(function (a, b) {
      return (a.hp / a.maxHp) - (b.hp / b.maxHp);
    })[0];
    if (target && target.hp < target.maxHp) {
      aria.lastRenewTargetId = target.id;
      state.vfxEvents.push({ type: "renew_bloom", x: target.baseX, y: target.baseY - 12 });
      VK.Combat.applyHeal(state, aria, target, aria.renew);
      return true;
    }
    return false;
  }

  return {
    tryCastHeroSkill: tryCastHeroSkill,
    tickAriaRenew: tickAriaRenew,
    tickAriaPassiveDispel: tickAriaPassiveDispel,
    tryCastBossSkill: tryCastBossSkill,
    castBossClubSlam: castBossClubSlam,
    castBossSummonMiniOgres: castBossSummonMiniOgres,
    castBossSkyWeb: castBossSkyWeb,
    castBossVenomFlood: castBossVenomFlood
  };
})();
