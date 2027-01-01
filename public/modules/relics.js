/* VK.Relics - Standalone Boss Treasure Chest relic system (draw, ownership, chest VFX, combat hooks) */
window.VK = window.VK || {};

VK.Relics = (function () {
  "use strict";

  var owned = {};
  var chestPhase = "NONE"; // NONE | CLOSED | OPENING | PICKER
  var chestElapsed = 0;
  var chestOpenElapsed = 0;
  var currentChoices = [];
  var onCompleteCb = null;
  var particles = [];
  var refs = {};
  var lastHealTime = -10;

  function init() {
    refs.modal = document.getElementById("vk-relic-modal");
    refs.cards = document.getElementById("vk-relic-cards");
    refs.canvas = document.getElementById("vk-canvas");

    if (refs.canvas) {
      refs.canvas.addEventListener("click", function () {
        if (chestPhase === "CLOSED") {
          openChest();
        }
      });
    }
    window.addEventListener("keydown", function (ev) {
      if (chestPhase === "CLOSED" && (ev.key === "Enter" || ev.key === " ")) {
        ev.preventDefault();
        openChest();
      }
    });
  }

  function reset() {
    owned = {};
    chestPhase = "NONE";
    chestElapsed = 0;
    chestOpenElapsed = 0;
    currentChoices = [];
    onCompleteCb = null;
    particles = [];
    lastHealTime = -10;
    if (refs.modal) refs.modal.classList.remove("on");
  }

  function has(id) {
    return !!owned[id];
  }

  function getOwned() {
    return Object.keys(owned);
  }

  function grant(id) {
    var def = VK.RelicData && VK.RelicData.getById(id);
    if (!def || owned[id]) return false;
    owned[id] = true;
    return true;
  }

  function isActive() {
    return chestPhase !== "NONE";
  }

  function getChestPhase() {
    return chestPhase;
  }

  function getCurrentChoices() {
    return currentChoices.slice();
  }

  function drawChoices(joinedHeroIds, count, rng) {
    var n = count || 3;
    var rand = rng || Math.random;
    var all = VK.RelicData ? VK.RelicData.getAll() : [];
    var heroSet = {};
    (joinedHeroIds || []).forEach(function (hid) { heroSet[hid] = true; });

    var pool = all.filter(function (r) {
      return heroSet[r.heroId] && !owned[r.id];
    });
    if (!pool.length) return [];

    // Group by hero to guarantee distinct heroes are chosen first
    var byHero = {};
    pool.forEach(function (r) {
      if (!byHero[r.heroId]) byHero[r.heroId] = [];
      byHero[r.heroId].push(r);
    });
    var heroKeys = Object.keys(byHero);
    // Shuffle each hero's list
    heroKeys.forEach(function (hk) {
      var arr = byHero[hk];
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(rand() * (i + 1));
        var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      }
    });
    // Shuffle hero order
    for (var hi = heroKeys.length - 1; hi > 0; hi--) {
      var hj = Math.floor(rand() * (hi + 1));
      var htmp = heroKeys[hi]; heroKeys[hi] = heroKeys[hj]; heroKeys[hj] = htmp;
    }

    var picks = [];
    // Pass 1: one random relic per distinct hero
    for (var k = 0; k < heroKeys.length && picks.length < n; k++) {
      var list = byHero[heroKeys[k]];
      if (list.length) picks.push(list.shift());
    }
    // Pass 2: fill remaining slots from leftover pool
    var rem = [];
    heroKeys.forEach(function (hk) { rem = rem.concat(byHero[hk]); });
    for (var ri = rem.length - 1; ri > 0; ri--) {
      var rj = Math.floor(rand() * (ri + 1));
      var rtmp = rem[ri]; rem[ri] = rem[rj]; rem[rj] = rtmp;
    }
    while (picks.length < n && rem.length) {
      picks.push(rem.shift());
    }
    return picks;
  }

  function renderPicker() {
    if (!refs.modal || !refs.cards) return;
    refs.cards.innerHTML = "";
    currentChoices.forEach(function (r) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "vk-relic-card";
      btn.setAttribute("data-relic-id", r.id);
      var heroBadgeColor = r.heroId === "aria" ? "#7fe3c4" : "#faca5c";
      btn.innerHTML =
        '<span class="vk-relic-ic">' + (r.ic || "\u2726") + '</span>' +
        '<span class="vk-relic-body">' +
          '<div class="vk-relic-who" style="color:' + heroBadgeColor + ';">' + r.heroName.toUpperCase() + ' \u00b7 RELIC</div>' +
          '<div class="vk-relic-nm">' + r.name + '</div>' +
          '<div class="vk-relic-ds">' + r.desc + '</div>' +
        '</span>' +
        '<span class="vk-relic-tier">UNIQUE</span>';
      btn.addEventListener("click", function () {
        pickRelic(r.id);
      });
      refs.cards.appendChild(btn);
    });
    refs.modal.classList.add("on");
  }

  function startChestSequence(joinedHeroIds, onComplete) {
    currentChoices = drawChoices(joinedHeroIds || ["knight", "aria"], 3);
    if (!currentChoices.length) {
      if (onComplete) onComplete();
      return false;
    }
    chestPhase = "CLOSED";
    chestElapsed = 0;
    chestOpenElapsed = 0;
    particles = [];
    onCompleteCb = onComplete || null;
    if (refs.modal) refs.modal.classList.remove("on");
    return true;
  }

  function openChest() {
    if (chestPhase !== "CLOSED") return false;
    chestPhase = "OPENING";
    chestOpenElapsed = 0;
    if (window.VK && VK.UI && VK.UI.playSfx) VK.UI.playSfx("chest_open");
    particles = [];
    for (var i = 0; i < 36; i++) {
      particles.push({
        x: 270 + (Math.random() - 0.5) * 64,
        y: 744 - Math.random() * 14,
        vx: (Math.random() - 0.5) * 90,
        vy: 60 + Math.random() * 140,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.75,
        size: 3 + Math.floor(Math.random() * 3)
      });
    }
    return true;
  }

  function pickRelic(id) {
    if (chestPhase !== "PICKER") return false;
    if (!grant(id)) return false;
    if (window.VK && VK.UI && VK.UI.playSfx) VK.UI.playSfx("relic_pick");
    chestPhase = "NONE";
    if (refs.modal) refs.modal.classList.remove("on");
    var cb = onCompleteCb;
    onCompleteCb = null;
    if (cb) cb(id);
    return true;
  }

  function update(dt) {
    if (chestPhase === "NONE") return;
    chestElapsed += dt;
    if (chestPhase === "OPENING") {
      chestOpenElapsed += dt;
      for (var i = particles.length - 1; i >= 0; i--) {
        var pt = particles[i];
        pt.life += dt;
        pt.x += pt.vx * dt;
        pt.y -= pt.vy * dt;
        pt.vy *= 0.96;
        if (pt.life >= pt.maxLife) particles.splice(i, 1);
      }
      if (chestOpenElapsed >= 0.95) {
        chestPhase = "PICKER";
        renderPicker();
      }
    }
  }

  function drawChest(ctx) {
    if (chestPhase === "NONE") return;
    var cx = 270;
    var cy = 768;
    var isOpen = chestPhase === "OPENING" || chestPhase === "PICKER";
    var openProg = isOpen ? Math.min(1, chestOpenElapsed / 0.45) : 0;

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // Ground contact shadow
    ctx.fillStyle = "rgba(12, 8, 16, 0.52)";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 34, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft golden aura around chest
    var pulse = 0.85 + 0.15 * Math.sin(chestElapsed * 5.2);
    var glowR = isOpen ? 92 : 60 * pulse;
    var g = ctx.createRadialGradient(cx, cy - 18, 6, cx, cy - 18, glowR);
    g.addColorStop(0, "rgba(255, 238, 150, " + (isOpen ? 0.68 : 0.36).toFixed(2) + ")");
    g.addColorStop(0.55, "rgba(250, 192, 62, " + (isOpen ? 0.32 : 0.14).toFixed(2) + ")");
    g.addColorStop(1, "rgba(250, 192, 62, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy - 18, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Pixel treasure chest base (crisp integer rects)
    var bx = cx - 28;
    var by = cy - 28;
    // Outline
    ctx.fillStyle = "#181014";
    ctx.fillRect(bx - 2, by - 2, 60, 32);
    // Dark oak body
    ctx.fillStyle = "#5c3317";
    ctx.fillRect(bx, by, 56, 28);
    // Horizontal plank highlight
    ctx.fillStyle = "#7a4722";
    ctx.fillRect(bx + 4, by + 4, 48, 6);
    ctx.fillRect(bx + 4, by + 16, 48, 6);
    // Gold straps
    ctx.fillStyle = "#d9a952";
    ctx.fillRect(bx, by, 56, 4);
    ctx.fillRect(bx, by + 24, 56, 4);
    ctx.fillRect(bx, by, 6, 28);
    ctx.fillRect(bx + 50, by, 6, 28);
    // Front gold latch
    ctx.fillStyle = "#faca5c";
    ctx.fillRect(cx - 6, by - 2, 12, 12);
    ctx.fillStyle = "#3a2210";
    ctx.fillRect(cx - 2, by + 2, 4, 6);

    // Chest lid (flips up & glows bright inside when opening!)
    if (!isOpen) {
      var ly = by - 18;
      ctx.fillStyle = "#181014";
      ctx.fillRect(bx - 2, ly - 2, 60, 20);
      ctx.fillStyle = "#703c1b";
      ctx.fillRect(bx, ly, 56, 18);
      ctx.fillStyle = "#915329";
      ctx.fillRect(bx + 4, ly + 4, 48, 6);
      ctx.fillStyle = "#f2c862";
      ctx.fillRect(bx, ly, 56, 4);
      ctx.fillRect(bx, ly, 6, 18);
      ctx.fillRect(bx + 50, ly, 6, 18);
      ctx.fillStyle = "#ffe596";
      ctx.fillRect(cx - 5, ly + 12, 10, 6);
    } else {
      // Open lid tilted up
      var lidH = Math.round(14 + openProg * 12);
      var ly2 = by - lidH;
      ctx.fillStyle = "#181014";
      ctx.fillRect(bx - 2, ly2 - 2, 60, lidH + 2);
      ctx.fillStyle = "#4d2a13";
      ctx.fillRect(bx, ly2, 56, lidH);
      ctx.fillStyle = "#f2c862";
      ctx.fillRect(bx, ly2, 56, 4);
      ctx.fillRect(bx, ly2, 6, lidH);
      ctx.fillRect(bx + 50, ly2, 6, lidH);

      // Radiant holy light beam shooting out of open chest
      var beamW = 54 + openProg * 42;
      var beamH = Math.round(160 + openProg * 280);
      var bg = ctx.createLinearGradient(cx - beamW / 2, 0, cx + beamW / 2, 0);
      bg.addColorStop(0, "rgba(255, 236, 140, 0)");
      bg.addColorStop(0.3, "rgba(255, 236, 140, 0.34)");
      bg.addColorStop(0.5, "rgba(255, 252, 224, 0.72)");
      bg.addColorStop(0.7, "rgba(255, 236, 140, 0.34)");
      bg.addColorStop(1, "rgba(255, 236, 140, 0)");
      ctx.fillStyle = bg;
      ctx.fillRect(cx - beamW / 2, by - beamH, beamW, beamH + 4);
    }

    // Sparkle particles
    particles.forEach(function (pt) {
      var a = Math.max(0, 1 - pt.life / pt.maxLife);
      ctx.fillStyle = "rgba(255, 244, 175, " + a.toFixed(2) + ")";
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    });

    // Crisp floating prompt when CLOSED
    if (chestPhase === "CLOSED") {
      var bob = Math.sin(chestElapsed * 5.0) * 3;
      var px = cx;
      var py = Math.round(cy - 76 + bob);
      ctx.font = "900 13px 'Trebuchet MS', sans-serif";
      var txt = "TAP TO OPEN";
      var tw = 112;
      ctx.fillStyle = "rgba(24, 17, 29, 0.92)";
      ctx.strokeStyle = "#faca5c";
      ctx.lineWidth = 2;
      ctx.fillRect(px - tw / 2, py - 14, tw, 28);
      ctx.strokeRect(px - tw / 2, py - 14, tw, 28);
      ctx.fillStyle = "#ffe38f";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(txt, px, py);
    }

    ctx.restore();
  }

  // ===== Clean combat trigger hooks (only active once player picks the relic) =====
  function getArmorMult(knight) {
    if (!knight || knight.id !== "knight") return 1;
    if (has("last_stand_plate") && knight.maxHp > 0 && (knight.hp / knight.maxHp) < 0.30) {
      return 2;
    }
    return 1;
  }

  function onBlock(knight, attacker, incomingDmg, state) {
    if (!knight || !state) return;
    if (has("mending_guard") && (state.elapsed - lastHealTime) >= 1.0) {
      lastHealTime = state.elapsed;
      var heal = Math.max(1, Math.round(knight.maxHp * 0.02));
      knight.hp = Math.min(knight.maxHp, knight.hp + heal);
      if (state.vfxEvents) {
        state.vfxEvents.push({ type: "relic_proc", style: "mend", x: knight.baseX, y: knight.baseY - 12 });
        state.vfxEvents.push({ type: "floating_text", x: knight.baseX, y: knight.baseY - 148, text: "+" + heal, color: "#7fe3c4", scale: 1.0 });
      }
    }
    if (has("thorned_aegis") && attacker && attacker.alive && incomingDmg > 0) {
      var refDmg = Math.max(1, Math.round(incomingDmg * 0.30));
      attacker.hp = Math.max(0, attacker.hp - refDmg);
      if (attacker.hp <= 0 && attacker.alive) { attacker.alive = false; attacker.deathFade = 1.0; }
      if (state.vfxEvents) {
        state.vfxEvents.push({ type: "relic_proc", style: "thorns", x: knight.baseX + 24, y: knight.baseY - 12, dx: 55 });
        state.vfxEvents.push({ type: "floating_text", x: attacker.baseX, y: attacker.baseY - (attacker.isBoss ? 156 : 92), text: "-" + refDmg, color: "#ffbd59", scale: 1.0 });
      }
    }
  }

  function onShieldBreak(shieldValue, state, owner) {
    if (!has("shattering_ward") || !state || shieldValue <= 0) return;
    var burst = Math.max(1, Math.round(shieldValue * 0.60));
    if (state.vfxEvents && owner) state.vfxEvents.push({ type: "relic_proc", style: "shatter", x: owner.baseX, y: owner.baseY - 12 });
    (state.enemies || []).forEach(function (e) {
      if (!e.alive) return;
      e.hp = Math.max(0, e.hp - burst);
      if (e.hp <= 0 && e.alive) { e.alive = false; e.deathFade = 1.0; }
      if (state.vfxEvents) state.vfxEvents.push({ type: "floating_text", x: e.baseX, y: e.baseY - (e.isBoss ? 156 : 92), text: "-" + burst, color: "#ffe38f", scale: 1.0 });
    });
  }

  function onOverheal(target, overhealAmount, state) {
    if (!has("overflow_aegis") || !target || !target.alive || overhealAmount <= 0) return;
    var gain = Math.round(overhealAmount * 0.40);
    if (gain <= 0) return;
    var cap = Math.round(target.maxHp * 0.25);
    var before = target.shield || 0;
    target.shield = Math.min(cap, before + gain);
    if (target.shield > before && state && state.vfxEvents) {
      state.vfxEvents.push({ type: "relic_proc", style: "overflow", x: target.baseX, y: target.baseY - 12 });
    }
  }

  function onDispelSuccess(state) {
    if (!has("cleansing_light") || !state) return;
    (state.heroes || []).forEach(function (h) {
      if (!h.alive) return;
      var heal = Math.max(1, Math.round(h.maxHp * 0.06));
      h.hp = Math.min(h.maxHp, h.hp + heal);
      if (state.vfxEvents) {
        state.vfxEvents.push({ type: "relic_proc", style: "cleanse", x: h.baseX, y: h.baseY - 12 });
        state.vfxEvents.push({ type: "floating_text", x: h.baseX, y: h.baseY - 148, text: "+" + heal, color: "#fff3b0", scale: 1.0 });
      }
    });
  }

  // ===== v4.23 Sylva relics (descriptions in relics/data.js; Aimed Shot / poison stacks
  // do not exist in this slice, so Deadeye counts arrows and Venom counts stacks) =====
  // Deadeye Rhythm: every 4th arrow is the Aimed Shot; the next arrow is a guaranteed crit.
  function sylvaArrowPlan(sylva) {
    if (!sylva || !has("deadeye_rhythm")) return null;
    if (sylva.deadeyeNextCrit) {
      sylva.deadeyeNextCrit = false;
      return { forceCrit: true };
    }
    sylva.deadeyeCount = (sylva.deadeyeCount || 0) + 1;
    if (sylva.deadeyeCount >= 4) {
      sylva.deadeyeCount = 0;
      return { aimed: true };
    }
    return {};
  }

  function onSylvaArrowHit(state, sylva, target, dmg, isCrit, plan) {
    if (!state || !sylva || !target) return;
    if (plan && plan.aimed && has("deadeye_rhythm")) {
      sylva.deadeyeNextCrit = true;
      if (state.vfxEvents) state.vfxEvents.push({ type: "relic_proc", style: "deadeye", x: sylva.baseX, y: sylva.baseY - 12 });
    }
    // Piercing Crits: crit arrow strikes the next foe behind (nearest alive, larger baseX) for 60%
    if (isCrit && has("piercing_crits") && window.VK && VK.Combat) {
      var behind = (state.enemies || []).filter(function (e) {
        return e.alive && e !== target && e.baseX > target.baseX;
      }).sort(function (a, b) { return a.baseX - b.baseX; })[0];
      if (behind) {
        if (state.vfxEvents) {
          state.vfxEvents.push({ type: "projectile", style: "arrow_pierce",
            sx: target.baseX + 6, sy: target.baseY - (target.isBoss ? 84 : 52),
            tx: behind.baseX - 8, ty: behind.baseY - (behind.isBoss ? 84 : 52) });
        }
        VK.Combat.applyDamage(state, sylva, behind, 1.0, "pierce",
          { fixedDmg: Math.max(1, Math.round(dmg * 0.60)), textColor: "#bfe6ff" });
      }
    }
    // Venom Burst: each arrow adds a poison stack; the 5th detonates for 3s of poison
    // damage at once (poison rate 20% of Sylva atk per second -> 60% atk burst), stacks reset.
    if (has("venom_burst") && target.alive && window.VK && VK.Combat) {
      target.venomStacks = (target.venomStacks || 0) + 1;
      if (target.venomStacks >= 5) {
        target.venomStacks = 0;
        if (state.vfxEvents) state.vfxEvents.push({ type: "relic_proc", style: "venom", x: target.baseX, y: target.baseY - 12 });
        VK.Combat.applyDamage(state, sylva, target, 1.0, "venom_burst",
          { fixedDmg: Math.max(1, Math.round(sylva.atk * 0.20 * 3)), textColor: "#7ee787" });
      } else if (state.vfxEvents) {
        state.vfxEvents.push({ type: "relic_proc", style: "venom_stack", x: target.baseX, y: target.baseY - 12 });
      }
    }
  }

  return {
    init: init,
    reset: reset,
    has: has,
    getOwned: getOwned,
    grant: grant,
    isActive: isActive,
    getChestPhase: getChestPhase,
    getCurrentChoices: getCurrentChoices,
    drawChoices: drawChoices,
    startChestSequence: startChestSequence,
    openChest: openChest,
    pickRelic: pickRelic,
    update: update,
    drawChest: drawChest,
    getArmorMult: getArmorMult,
    onBlock: onBlock,
    onShieldBreak: onShieldBreak,
    onOverheal: onOverheal,
    onDispelSuccess: onDispelSuccess,
    sylvaArrowPlan: sylvaArrowPlan,
    onSylvaArrowHit: onSylvaArrowHit
  };
})();
