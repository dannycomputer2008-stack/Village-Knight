/* VK.StoryData - Pure script, killer-fact table & speaker definitions (reusable across all zones) */
window.VK = window.VK || {};

VK.StoryData = (function () {
  "use strict";

  var SPEAKERS = {
    NARRATOR: {
      name: "CHRONICLE",
      portraitKey: null,
      emblem: "\u2726",
      color: "#d9c3ff"
    },
    KING: {
      name: "KING",
      portraitKey: "king",
      color: "#faca5c"
    },
    HIGH_PRIEST: {
      name: "HIGH PRIEST",
      portraitKey: "high_priest",
      color: "#fff0b8"
    },
    KNIGHT: {
      name: "KNIGHT",
      portraitKey: "hero_knight",
      color: "#b7d6ff"
    },
    ARIA: {
      name: "ARIA",
      portraitKey: "hero_aria",
      color: "#ffe296"
    },
    OGRE_KING: {
      name: "OGRE KING",
      portraitKey: "ogre_king",
      color: "#ff7e66"
    },
    SYLVA: {
      name: "SYLVA",
      portraitKey: "hero_sylva",
      color: "#a8e67e"
    },
    SPIDER_QUEEN: {
      name: "SPIDER QUEEN",
      portraitKey: "boss_spider_queen",
      color: "#c49bff"
    }
  };

  // Objective facts only — zero strategy advice (matches v3.0 design intent, aligned to v4.5 mechanics)
  var KILLER_FACTS = {
    boss_spider_queen: "The Spider Queen's thrown webs pierce shield and guards. Armor is the only thing that reduces them.",
    mob_treant: "The Treant is a sturdy melee monster dealing physical branch-slam damage.",
    mob_web_spider: "The Web Spider is a ranged monster dealing poison damage that can web heroes.",
    mob_spore_shroomie: "The Spore Shroomie is an AoE monster spraying poison clouds across the party.",
    boss_ogre_king: "The Ogre King slams his club to stun the whole party for 2s, roars to summon two killable Mini Ogres, and enrages below 35% HP with double attack speed.",
    mob_mini_ogre: "The Mini Ogre is a melee summon called by the Ogre King's roar, dealing physical damage until defeated.",
    mob_rooster: "The Screeching Rooster is an AoE monster — its blast hits the whole party and cannot be blocked. It can stun the party, and explodes on death.",
    mob_scarecrow: "The Cursed Scarecrow is a ranged monster dealing shadow damage, growing stronger the longer it stays alive.",
    mob_cow: "The Angry Cow is a melee monster dealing physical charge damage.",
    default: "Every land holds a melee, a ranged and an AoE monster. Ranged and AoE monsters hit harder the longer they stay alive."
  };

  var SCENES = {
    opening_palace: {
      id: "opening_palace",
      backdrop: "palace_summon",
      summonLineIndex: 1,
      lines: [
        { speaker: "KING", text: "High Priest, summon a hero! The Demon King has stolen my daughter, Princess Lina!" },
        { speaker: "HIGH_PRIEST", text: "By the Light that watches over this kingdom... come forth, brave soul!" },
        { speaker: "KNIGHT", text: "...Where am I? A palace? A king?" },
        { speaker: "KING", text: "Knight, please — save Lina. His corruption already eats my villages, and no one here can reach his castle." },
        { speaker: "KNIGHT", text: "Then I will go. I will bring your daughter home. You have my sword." },
        { speaker: "HIGH_PRIEST", text: "First, the village. Aria, a priest of the Light, holds its chapel against his monsters. Free her, and she will aid you." }
      ]
    },
    zone1_boss_intro: {
      id: "zone1_boss_intro",
      backdrop: "overlay",
      lines: [
        { speaker: "ARIA", text: "Help! The Ogre King burned our chapel and locked me in this cage!" },
        { speaker: "OGRE_KING", text: "ROAR! My club will smash you flat — and my roar will call my little ones!" }
      ]
    },
    zone1_rescue_aria: {
      id: "zone1_rescue_aria",
      backdrop: "overlay",
      lines: [
        { speaker: "ARIA", text: "Thank the Light! I am Aria, priest of this village. The Ogre King burned our chapel — my people are hiding in the hills." },
        { speaker: "KNIGHT", text: "Come with me, Aria. We end the one who sent it, and your village rebuilds in peace." },
        { speaker: "ARIA", text: "Gladly. I have no normal attack — only skills. My heal and shield find whoever is hurt worst, my group heals cover everyone, and my Dispel breaks webs, fear and freezing." }
      ]
    },
    zone1_to_forest: {
      id: "zone1_to_forest",
      backdrop: "overlay",
      lines: [
        { speaker: "ARIA", text: "The forest... Sylva's people live there. The corruption reached it too — the trees are screaming." },
        { speaker: "KNIGHT", text: "Then we hurry. No one stays in a cage on my road." }
      ]
    },
    forest_boss_intro: {
      id: "forest_boss_intro",
      backdrop: "overlay",
      lines: [
        { speaker: "SYLVA", text: "Careful! Her webs fall from the sky, she floods us with venom — and her thrown webs pierce shield and guards. Only armor softens them!" },
        { speaker: "SPIDER_QUEEN", text: "Sssuch pretty prey... the forest dies, and you die with it." }
      ]
    },
    forest_rescue_sylva: {
      id: "forest_rescue_sylva",
      backdrop: "overlay",
      lines: [
        { speaker: "SYLVA", text: "Finally! Sylva, elf archer. The Spider Queen's corruption is killing my forest tree by tree." },
        { speaker: "KNIGHT", text: "Then walk with us. The road leads to the one poisoning it." },
        { speaker: "SYLVA", text: "Good. My arrows are single-target and they do not miss bosses. Crowds are someone else's problem." }
      ]
    },
    forest_to_swamp: {
      id: "forest_to_swamp",
      backdrop: "overlay",
      lines: [
        { speaker: "SYLVA", text: "A swamp. And... I hear an old man swearing somewhere in it. In a cage, by the sound of the bars." },
        { speaker: "ARIA", text: "Old Bram? He taught half the court mages. What is he doing in a cage in a swamp?" },
        { speaker: "KNIGHT", text: "Whatever it is, we are getting him out." }
      ]
    }
  };

  function getKillerFact(defId) {
    return (defId && KILLER_FACTS[defId]) ? KILLER_FACTS[defId] : KILLER_FACTS.default;
  }

  function buildReviveScene(statsText, killerDefId) {
    var hint = getKillerFact(killerDefId);
    return {
      id: "revive_palace",
      backdrop: "palace_revive",
      summonLineIndex: 2,
      lines: [
        { speaker: "NARRATOR", text: statsText },
        { speaker: "KING", text: "High Priest! Bring him back — Lina still waits for her knight!" },
        { speaker: "HIGH_PRIEST", text: "By the Light... rise, Knight. Rise and try again." },
        { speaker: "HIGH_PRIEST", text: "One thing, before you go. " + hint },
        { speaker: "KNIGHT", text: "...I died? Then I go again. Smarter this time." },
        { speaker: "KING", text: "Go. Rescue Aria in the village, gather your companions, and save my daughter." }
      ]
    };
  }

  function getScene(id) {
    return SCENES[id] || null;
  }

  function getSpeaker(key) {
    return SPEAKERS[key] || { name: key, portraitKey: "hero_knight", color: "#f4e8d2" };
  }

  return {
    SPEAKERS: SPEAKERS,
    KILLER_FACTS: KILLER_FACTS,
    SCENES: SCENES,
    getKillerFact: getKillerFact,
    buildReviveScene: buildReviveScene,
    getScene: getScene,
    getSpeaker: getSpeaker
  };
})();
