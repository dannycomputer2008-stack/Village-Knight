/* VK.I18N - v4.17 English-only UI string table */
window.VK = window.VK || {};

VK.I18N = (function () {
  "use strict";

  var STRINGS = {
    zone_village: "VILLAGE",
    zone_forest: "FOREST",
    version_tag: "v4.18",
    auto_badge: "AUTO",
    wave_1: "WAVE 1 / 4",
    wave_2: "WAVE 2 / 4",
    wave_3: "WAVE 3 / 4",
    wave_boss: "BOSS",
    marching: "ADVANCING...",
    hero_knight: "Knight",
    hero_aria: "Aria",
    hero_sylva: "Sylva",
    mob_rooster: "Screeching Rooster",
    mob_treant: "Treant",
    mob_web_spider: "Web Spider",
    mob_spore_shroomie: "Spore Shroomie",
    boss_spider_queen: "Spider Queen",
    mob_cow: "Angry Cow",
    mob_scarecrow: "Cursed Scarecrow",
    mob_mini_ogre: "Mini Ogre",
    boss_ogre_king: "Ogre King",
    block: "BLOCK",
    screech: "SCREECH STUN!",
    stun: "STUN!",
    stun_dur: "STUN! 2.0s",
    death_blast: "DEATH BLAST!",
    club_slam: "CLUB SLAM!",
    sky_web: "SKY WEB!",
    venom_flood: "VENOM FLOOD!",
    webbed: "WEBBED!",
    dispel: "DISPEL!",
    pierce: "PIERCE!",
    rescue_sylva_title: "SYLVA RESCUED!",
    rescue_sylva_body: "My arrows never miss a boss. Let us clear the corruption!",
    rescue_sylva_join: "Sylva joined the party!",
    summon_roar: "SUMMON ROAR!",
    enraged: "ENRAGED! x2 SPD",
    level_up: "LEVEL UP!",
    cage_help: "HELP!",
    rescue_title: "ARIA RESCUED!",
    rescue_line: "Thank you, brave Knight! I'll heal you on the road ahead.",
    party_join: "Aria joined the party!",
    victory: "VILLAGE CLEARED",
    defeat: "DEFEAT",
    pause_title: "Pause / Resume",
    sound_title: "Mute / Unmute"
  };

  function t(key) {
    return Object.prototype.hasOwnProperty.call(STRINGS, key) ? STRINGS[key] : key;
  }

  return {
    STRINGS: STRINGS,
    t: t
  };
})();
