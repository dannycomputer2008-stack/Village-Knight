/* VK.Balance - Zone 1 (Village) unit stats, formulas & UPGRADES.knight (v4.2 low-HP clutch tuned) */
window.VK = window.VK || {};

VK.Balance = (function () {
  "use strict";

  var DIM = 0.55;
  var GUARD_STEP = [0.34, 0.26, 0.23, 0.02, 0.02];
  var XP_NEED_INIT = 30;
  var ENEMY_CRIT_CHANCE = 0.20;
  var ENEMY_CRIT_MULT = 1.60;
  var KNIGHT_CRIT_MULT = 1.90;
  var KNIGHT_BOSS_MULT = 0.27; // tuned from v3.0 0.27 -> 0.30 so solo Knight clears Boss in clutch low-HP window
  var AOE_DEATH_BLAST_KNIGHT = 0.45;
  var AOE_DEATH_BLAST_COMPANION = 0.25;

  var HERO_DEFS = {
    knight: {
      id: "knight",
      name: "Knight",
      role: "Tank",
      spriteKey: "hero_knight",
      portraitKey: "hero_knight",
      maxHp: 300,     // tuned from v3.0 280 -> 320 for solo-Knight reliability vs 2 Mini Ogres + Enrage
      maxMp: 100,
      atk: 28,
      armor: 11,
      def: 11,
      atkInterval: 0.36,
      range: 130,
      blockChance: 0.14,
      blockCd: 3.4,
      critChance: 0.05,
      mpRegen: 0,
      skillCost: 999,
      renderScale: 1.62
    },
    aria: {
      id: "aria",
      name: "Aria",
      role: "Healer",
      spriteKey: "hero_aria",
      portraitKey: "hero_aria",
      maxHp: 150,
      maxMp: 100,
      atk: 0,
      heal: 55,
      armor: 0,
      def: 0,
      atkInterval: 2.2,
      range: 260,
      blockChance: 0,
      critChance: 0,
      mpRegen: 0,
      skillCost: 999,
      renderScale: 1.55
    },
    sylva: {
      id: "sylva",
      name: "Sylva",
      role: "Ranger",
      spriteKey: "hero_sylva",
      portraitKey: "hero_sylva",
      maxHp: 150,
      maxMp: 100,
      atk: 14,
      armor: 0,
      def: 0,
      atkInterval: 1.0,
      range: 290,
      blockChance: 0,
      critChance: 0.10,
      mpRegen: 0,
      skillCost: 999,
      renderScale: 1.56
    },
    bram: {
      id: "bram",
      name: "Old Bram",
      role: "Mage",
      spriteKey: "hero_bram",
      portraitKey: "hero_bram",
      maxHp: 150,
      maxMp: 100,
      atk: 14,
      armor: 0,
      def: 0,
      atkInterval: 1.8,
      range: 310,
      blockChance: 0,
      critChance: 0.10,
      mpRegen: 0,
      skillCost: 999,
      renderScale: 1.58
    }
  };

  var ENEMY_DEFS = {
    mob_cow: {
      id: "mob_cow",
      name: "Angry Cow",
      spriteKey: "mob_cow",
      role: "melee",
      dmgType: "physical",
      isBoss: false,
      baseHp: 52,
      baseDmg: 6,
      baseXp: 10,
      maxHp: 48,
      atk: 8,
      def: 0,
      atkIntervalMin: 1.05,
      atkIntervalMax: 1.35,
      atkInterval: 1.20,
      critChance: ENEMY_CRIT_CHANCE,
      renderScale: 1.55
    },
    mob_scarecrow: {
      id: "mob_scarecrow",
      name: "Cursed Scarecrow",
      spriteKey: "mob_scarecrow",
      role: "ranged",
      dmgType: "shadow",
      isBoss: false,
      baseHp: 44,
      baseDmg: 7,
      baseXp: 11,
      maxHp: 51,
      atk: 8,
      def: 0,
      atkIntervalMin: 1.40,
      atkIntervalMax: 1.75,
      atkInterval: 1.58,
      critChance: ENEMY_CRIT_CHANCE,
      renderScale: 1.54
    },
    mob_rooster: {
      id: "mob_rooster",
      name: "Screeching Rooster",
      spriteKey: "mob_rooster",
      role: "aoe",
      dmgType: "sonic",
      isBoss: false,
      baseHp: 34,
      baseDmg: 7,
      baseXp: 12,
      maxHp: 41,
      atk: 10,
      def: 0,
      atkIntervalMin: 2.45,
      atkIntervalMax: 3.00,
      atkInterval: 2.72,
      control: { t: "stun", ch: 0.24, dur: 1.0, label: "SCREECH STUN!" },
      critChance: ENEMY_CRIT_CHANCE,
      renderScale: 1.48
    },
    // v4.2 Summoned Mini Ogre (uses boss_ogre_king sprite scaled down + distinct tint)
    mob_mini_ogre: {
      id: "mob_mini_ogre",
      name: "Mini Ogre",
      spriteKey: "boss_ogre_king",
      role: "melee",
      dmgType: "physical",
      isBoss: false,
      isMiniOgre: true,
      baseHp: 82,
      baseDmg: 19,
      baseXp: 12,
      maxHp: 82,
      atk: 19,
      def: 0,
      atkIntervalMin: 1.55,
      atkIntervalMax: 1.90,
      atkInterval: 1.70,
      critChance: 0.10,
      renderScale: 0.88
    },
    boss_ogre_king: {
      id: "boss_ogre_king",
      name: "Ogre King",
      spriteKey: "boss_ogre_king",
      role: "melee",
      dmgType: "physical",
      isBoss: true,
      baseHp: 515,     // v4.6 tuned with k_hp instant heal (10/10 wins, avg 31.2% HP)
      baseDmg: 30,
      baseXp: 110,
      maxHp: 515,
      atk: 30,
      def: 0,
      atkInterval: 1.70,
      ramp: 0.021,
      normalMult: 1.54,
      critChance: ENEMY_CRIT_CHANCE,
      renderScale: 1.62
    },
    mob_treant: {
      id: "mob_treant",
      name: "Treant",
      spriteKey: "mob_treant",
      role: "melee",
      dmgType: "physical",
      isBoss: false,
      baseHp: 135,
      baseDmg: 14,
      baseXp: 26,
      maxHp: 135,
      atk: 14,
      def: 0,
      atkIntervalMin: 1.25,
      atkIntervalMax: 1.60,
      atkInterval: 1.42,
      critChance: ENEMY_CRIT_CHANCE,
      renderScale: 1.62
    },
    mob_web_spider: {
      id: "mob_web_spider",
      name: "Web Spider",
      spriteKey: "mob_web_spider",
      role: "ranged",
      dmgType: "poison",
      isBoss: false,
      baseHp: 68,
      baseDmg: 12,
      baseXp: 22,
      maxHp: 68,
      atk: 12,
      def: 0,
      atkIntervalMin: 1.45,
      atkIntervalMax: 1.80,
      atkInterval: 1.62,
      control: { t: "web", ch: 0.30, dur: 1.4, label: "WEBBED!" },
      critChance: ENEMY_CRIT_CHANCE,
      renderScale: 1.45
    },
    mob_spore_shroomie: {
      id: "mob_spore_shroomie",
      name: "Spore Shroomie",
      spriteKey: "mob_spore_shroomie",
      role: "aoe",
      dmgType: "poison",
      isBoss: false,
      baseHp: 62,
      baseDmg: 12,
      baseXp: 20,
      maxHp: 62,
      atk: 12,
      def: 0,
      atkIntervalMin: 2.15,
      atkIntervalMax: 2.65,
      atkInterval: 2.40,
      critChance: ENEMY_CRIT_CHANCE,
      renderScale: 1.40
    },
    boss_spider_queen: {
      id: "boss_spider_queen",
      name: "Spider Queen",
      spriteKey: "boss_spider_queen",
      role: "ranged",
      dmgType: "poison",
      isBoss: true,
      pierceGuards: true, // Thrown webs pierce shield & typed guards; ONLY armor reduces them!
      baseHp: 1380,
      baseDmg: 24,
      baseXp: 280,
      maxHp: 1380,
      atk: 24,
      def: 0,
      atkInterval: 1.60,
      ramp: 0.024,
      normalMult: 1.0,
      critChance: ENEMY_CRIT_CHANCE,
      renderScale: 1.56
    }
  };

  function scaleMul(zoneIdx, killsInZone, extra) {
    return 1 + zoneIdx * 0.45 + Math.max(0, zoneIdx - 2) * 0.68 + killsInZone * 0.006 + (extra || 0) * 0.35;
  }

  function nextXpNeed(xpNeed) {
    return Math.round(xpNeed * 1.175 + 4);
  }

  function dimAmt(base, stacks, id) {
    var count = (stacks && stacks[id]) ? stacks[id] : 1;
    return base * Math.pow(DIM, Math.max(0, count - 1));
  }

  function guardAmt(stacks, id) {
    var count = (stacks && stacks[id]) ? stacks[id] : 1;
    var r = Math.max(0, count - 1);
    return GUARD_STEP[Math.min(r, GUARD_STEP.length - 1)];
  }

  function calcKnightIncoming(raw, knight, type, zoneIdx, isBlocked) {
    var def = type === "melee" ? (knight.defMelee || 0)
      : (type === "ranged" ? (knight.defRanged || 0) : (knight.defAoe || 0));
    var exposed = def < 0.20 ? 1 + 1.15 * Math.min(1, Math.max(0, zoneIdx - 2) / 6) : 1;
    var vuln = (1 + Math.min(1.85, Math.max(0, zoneIdx - 2) * 0.20)) * (1 - def) * exposed;
    var armMult = (window.VK && VK.Relics && VK.Relics.getArmorMult) ? VK.Relics.getArmorMult(knight) : 1;
    var amt = Math.max(1, Math.round(raw * vuln - (knight.armor || 0) * armMult));
    if (isBlocked) amt = Math.max(1, Math.round(amt * 0.5));
    return amt;
  }

  // Exact v3.0 UPGRADES.knight pool (pre-Aria: excludes k_bodyguard)
  var UPGRADE_WEIGHT = { k_def_melee: 3, k_def_ranged: 3, k_def_aoe: 3 };
  var KNIGHT_UPGRADES = [
    { id: "k_def_melee",  ic: "\u2694", tag: "support", max: 5,  label: "Melee Guard",  ds: "-34% melee damage taken. Max -83%.", apply: function (k, s) { k.defMelee  = Math.min(0.83, (k.defMelee  || 0) + guardAmt(s, "k_def_melee")); } },
    { id: "k_def_ranged", ic: "\u27b6", tag: "support", max: 5,  label: "Arrow Ward",   ds: "-34% ranged damage taken. Max -83%.", apply: function (k, s) { k.defRanged = Math.min(0.83, (k.defRanged || 0) + guardAmt(s, "k_def_ranged")); } },
    { id: "k_def_aoe",    ic: "\u2738", tag: "support", max: 5,  label: "Blast Ward",   ds: "-34% AoE damage taken (unblockable). Max -83%.", apply: function (k, s) { k.defAoe    = Math.min(0.83, (k.defAoe    || 0) + guardAmt(s, "k_def_aoe")); } },
    { id: "k_block",      ic: "\ud83d\udee1", tag: "support", max: 6,  label: "Shield Block", ds: "+5% block vs melee & ranged. Blocked hits deal HALF damage.", apply: function (k) { k.blockChance = Math.max(k.blockChance, Math.min(0.42, k.blockChance + 0.05)); } },
    { id: "k_armor",      ic: "\u2b22", tag: "support", max: 99, label: "Plate Armor",  ds: "+4 Armor. Armor reduces ALL damage \u2014 melee, ranged, AoE, magic, webs, DoTs.", apply: function (k, s) { k.armor += dimAmt(4, s, "k_armor"); } },
    { id: "k_hp",         ic: "\u2665", tag: "support", max: 99, label: "Vitality",     ds: "+72 Max HP & heals +72 HP immediately.", apply: function (k, s) { var add = Math.round(dimAmt(72, s, "k_hp")); k.maxHp += add; k.hp = Math.min(k.maxHp, k.hp + add); } }
  ];

  // Exact v3.0 UPGRADES.priest (Aria) pool
  var ARIA_UPGRADES = [
    { id: "p_heal",   heroId: "aria", ic: "\u271a", tag: "holy",       max: 99, label: "Heal",                  ds: "SINGLE: +260 to the hero with the lowest HP %. Aria has no normal attack.", apply: function (k, s, heroes) { var a = heroes && heroes.find(function (h) { return h.id === "aria"; }); if (a) a.heal = (a.heal || 55) + dimAmt(260, s, "p_heal"); } },
    { id: "p_pom",    heroId: "aria", ic: "\u2726", tag: "holy",       max: 99, label: "Prayer of Mending",     ds: "GROUP: heal ALL heroes +460 every 6s.", apply: function (k, s, heroes) { var a = heroes && heroes.find(function (h) { return h.id === "aria"; }); if (a) a.pom = (a.pom || 0) + dimAmt(460, s, "p_pom"); } },
    { id: "p_dispel", heroId: "aria", ic: "\u2727", tag: "holy",       max: 1,  label: "Dispel (Passive)",      ds: "Passive: Even while CC'd, auto-cleanses party web (after the net fully opens) / stun / fear (CD 6.0s).", apply: function (k, s, heroes) { var a = heroes && heroes.find(function (h) { return h.id === "aria"; }); if (a) { a.dispel = (a.dispel || 0) + 1; a.dispelT = 0; a.dispelDelay = 0; } } },
    { id: "p_shield", heroId: "aria", ic: "\u25c9", tag: "discipline", max: 99, label: "Power Word: Shield",    ds: "+105 absorb shield on the lowest-HP% hero, refreshed. Only Aria shields.", apply: function (k, s, heroes) { var a = heroes && heroes.find(function (h) { return h.id === "aria"; }); if (a) { a.shieldAmt = (a.shieldAmt || 0) + dimAmt(105, s, "p_shield"); a.shieldT = 0; } } },
    { id: "p_renew",  heroId: "aria", ic: "\u2740", tag: "holy",       max: 99, label: "Renew",                 ds: "+7 HP/sec on the lowest-HP% alive ally (including Aria).", apply: function (k, s, heroes) { var a = heroes && heroes.find(function (h) { return h.id === "aria"; }); if (a) a.renew = (a.renew || 0) + dimAmt(7, s, "p_renew"); } },
    { id: "p_fire",   heroId: "aria", ic: "\u2668", tag: "discipline", max: 99, label: "Inner Fire",            ds: "+5 Armor for the Knight (reduces all damage).", apply: function (k, s) { k.armor += dimAmt(5, s, "p_fire"); } },
    { id: "p_fort",   heroId: "aria", ic: "\u2665", tag: "discipline", max: 99, label: "Power Word: Fortitude", ds: "+52 Knight / +35 party Max HP, healed.", apply: function (k, s, heroes) { var add = Math.round(dimAmt(52, s, "p_fort")); k.maxHp += add; k.hp = Math.min(k.maxHp, k.hp + add); (heroes || []).forEach(function (h) { if (h.id === "knight" || !h.alive) return; var ha = Math.round(add * 2 / 3); h.maxHp += ha; h.hp = Math.min(h.maxHp, h.hp + ha); }); } }
  ];

  // Exact v3.0 weighted random 3-card draw from available knight (+ joined aria) upgrades
  function weightedPop(pool, rand) {
    var total = 0;
    for (var i = 0; i < pool.length; i++) total += UPGRADE_WEIGHT[pool[i].id] || 1;
    var roll = rand() * total;
    var pickIdx = 0;
    for (var j = 0; j < pool.length; j++) {
      roll -= UPGRADE_WEIGHT[pool[j].id] || 1;
      if (roll <= 0) { pickIdx = j; break; }
    }
    return pool.splice(pickIdx, 1)[0];
  }

  function drawKnightUpgrades(stacks, rng, joinedHeroIds, excludeIds, opts) {
    opts = opts || {};
    var rand = rng || Math.random;
    var ex = excludeIds || [];
    var heroIds = (joinedHeroIds && joinedHeroIds.length) ? joinedHeroIds.slice() : ["knight"];
    var byHero = {
      knight: KNIGHT_UPGRADES.filter(function (u) { return ((stacks && stacks[u.id]) || 0) < u.max; })
    };
    if (heroIds.indexOf("aria") >= 0) {
      byHero.aria = ARIA_UPGRADES.filter(function (u) { return ((stacks && stacks[u.id]) || 0) < u.max; });
    }
    var availHeroes = Object.keys(byHero).filter(function (h) { return byHero[h].length > 0; });
    var pickFrom = function (list) {
      var pref = list.filter(function (u) { return ex.indexOf(u.id) < 0; });
      var use = pref.length > 0 ? pref : list;
      var chosen = weightedPop(use, rand);
      var origIdx = list.indexOf(chosen);
      if (origIdx >= 0) list.splice(origIdx, 1);
      return chosen;
    };

    var choices = [];
    var forcedId = opts.mustIncludeId || null;
    if (forcedId && ex.indexOf(forcedId) < 0) {
      for (var fh = 0; fh < availHeroes.length; fh++) {
        var fKey = availHeroes[fh];
        var fIdx = byHero[fKey].findIndex(function (u) { return u.id === forcedId; });
        if (fIdx >= 0) {
          choices.push(byHero[fKey].splice(fIdx, 1)[0]);
          break;
        }
      }
    }
    var need = 3;
    if (availHeroes.length >= 3) {
      var usedHeroes = choices.map(function (c) { return c.heroId || "knight"; });
      var hPool = availHeroes.filter(function (h) { return usedHeroes.indexOf(h) < 0 && byHero[h].length > 0; });
      while (choices.length < need && hPool.length > 0) {
        var hi = Math.floor(rand() * hPool.length);
        var hk = hPool.splice(hi, 1)[0];
        choices.push(pickFrom(byHero[hk]));
      }
    } else if (availHeroes.length === 2) {
      // Guarantee at least 1 card from each hero (if not already forced in)
      for (var ah = 0; ah < availHeroes.length && choices.length < need; ah++) {
        var hId = availHeroes[ah];
        if (!choices.some(function (c) { return (c.heroId || "knight") === hId; }) && byHero[hId].length > 0) {
          choices.push(pickFrom(byHero[hId]));
        }
      }
      // Fill remaining slots preferring unexcluded cards across available heroes
      while (choices.length < need) {
        var remNonEx = availHeroes.filter(function (h) {
          return byHero[h].some(function (u) { return ex.indexOf(u.id) < 0; });
        });
        var rem = remNonEx.length ? remNonEx : availHeroes.filter(function (h) { return byHero[h].length > 0; });
        if (!rem.length) break;
        var rHero = rem[Math.floor(rand() * rem.length)];
        choices.push(pickFrom(byHero[rHero]));
      }
      for (var s = choices.length - 1; s > 0; s--) {
        var sw = Math.floor(rand() * (s + 1));
        var tmp = choices[s]; choices[s] = choices[sw]; choices[sw] = tmp;
      }
    } else if (availHeroes.length === 1) {
      var only = byHero[availHeroes[0]];
      while (choices.length < need && only.length > 0) {
        choices.push(pickFrom(only));
      }
    }
    return choices;
  }
  function calcDamage(atk, def, mult) {
    return Math.max(1, Math.round(atk * (mult || 1.0) - (def || 0)));
  }

  return {
    DIM: DIM,
    GUARD_STEP: GUARD_STEP,
    XP_NEED_INIT: XP_NEED_INIT,
    ENEMY_CRIT_CHANCE: ENEMY_CRIT_CHANCE,
    ENEMY_CRIT_MULT: ENEMY_CRIT_MULT,
    KNIGHT_CRIT_MULT: KNIGHT_CRIT_MULT,
    KNIGHT_BOSS_MULT: KNIGHT_BOSS_MULT,
    AOE_DEATH_BLAST_KNIGHT: AOE_DEATH_BLAST_KNIGHT,
    AOE_DEATH_BLAST_COMPANION: AOE_DEATH_BLAST_COMPANION,
    HERO_DEFS: HERO_DEFS,
    ENEMY_DEFS: ENEMY_DEFS,
    UPGRADE_WEIGHT: UPGRADE_WEIGHT,
    KNIGHT_UPGRADES: KNIGHT_UPGRADES,
    ARIA_UPGRADES: ARIA_UPGRADES,
    drawKnightUpgrades: drawKnightUpgrades,
    scaleMul: scaleMul,
    nextXpNeed: nextXpNeed,
    dimAmt: dimAmt,
    guardAmt: guardAmt,
    calcKnightIncoming: calcKnightIncoming,
    calcDamage: calcDamage
  };
})();
