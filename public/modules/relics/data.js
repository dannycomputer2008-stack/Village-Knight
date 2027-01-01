/* VK.RelicData - Pure Boss Treasure Chest relic definitions (reusable across all maps) */
window.VK = window.VK || {};

VK.RelicData = (function () {
  "use strict";

  var RELICS = [
    {
      id: "mending_guard",
      heroId: "knight",
      heroName: "Knight",
      ic: "\u271a",
      name: "Mending Guard",
      desc: "Blocking heals the Knight for 2% max HP (max once per second).",
      map: "village"
    },
    {
      id: "thorned_aegis",
      heroId: "knight",
      heroName: "Knight",
      ic: "\u2739",
      name: "Thorned Aegis",
      desc: "Blocking reflects 30% of incoming damage back to the attacker.",
      map: "village"
    },
    {
      id: "last_stand_plate",
      heroId: "knight",
      heroName: "Knight",
      ic: "\ud83d\udee1",
      name: "Last-Stand Plate",
      desc: "Doubles the Knight's Armor while below 30% HP.",
      map: "village"
    },
    {
      id: "shattering_ward",
      heroId: "aria",
      heroName: "Aria",
      ic: "\u2738",
      name: "Shattering Ward",
      desc: "When Aria's shield breaks, it bursts for 60% of its shield value to nearby enemies.",
      map: "village"
    },
    {
      id: "overflow_aegis",
      heroId: "aria",
      heroName: "Aria",
      ic: "\u25c8",
      name: "Overflow Aegis",
      desc: "40% of Aria's overhealing converts into a shield, up to 25% max HP.",
      map: "village"
    },
    {
      id: "cleansing_light",
      heroId: "aria",
      heroName: "Aria",
      ic: "\u2726",
      name: "Cleansing Light",
      desc: "When Aria's Dispel succeeds, heals the whole party for 6% max HP.",
      map: "village"
    },
    {
      id: "piercing_crits",
      heroId: "sylva",
      heroName: "Sylva",
      ic: "\u27b6",
      name: "Piercing Crits",
      desc: "Her critical arrows pierce through and strike the next foe behind for 60% damage.",
      map: "forest"
    },
    {
      id: "deadeye_rhythm",
      heroId: "sylva",
      heroName: "Sylva",
      ic: "\u25ce",
      name: "Deadeye Rhythm",
      desc: "After Aimed Shot lands, her next arrow is a guaranteed critical.",
      map: "forest"
    },
    {
      id: "venom_burst",
      heroId: "sylva",
      heroName: "Sylva",
      ic: "\u2623",
      name: "Venom Burst",
      desc: "Poison stacks: the 5th stack on a foe detonates for 3 seconds of poison damage at once.",
      map: "forest"
    }
  ];

  function getAll() {
    return RELICS.slice();
  }

  function getById(id) {
    return RELICS.find(function (r) { return r.id === id; }) || null;
  }

  return {
    RELICS: RELICS,
    getAll: getAll,
    getById: getById
  };
})();
