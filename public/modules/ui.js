/* VK.UI - v4.2 English-only dynamic party tray + v3.0 Level-Up 3-card modal */
window.VK = window.VK || {};

VK.UI = (function () {
  "use strict";

  var audioCtx = null;
  var soundEnabled = true;
  var refs = {};
  var manifestRef = null;
  var renderedHeroIds = "";
  var renderedModalKey = "";
  var onTogglePause = null;
  var onPickUpgrade = null;
  var onReroll = null;
  var listenersBound = false;

  function tr(key) {
    return window.VK && VK.I18N ? VK.I18N.t(key) : key;
  }

  function ensureAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      var Ctor = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctor();
    }
    if (audioCtx && (audioCtx.state === "suspended" || audioCtx.state === "interrupted")) audioCtx.resume().catch(function () {});
  }

  function tone(freq, endFreq, dur, type, vol, delay) {
    if (!soundEnabled) return;
    try {
      ensureAudio();
      if (!audioCtx) return;
      var t0 = audioCtx.currentTime + (delay || 0);
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = type || "triangle";
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol || 0.06, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
    } catch (e) {}
  }

  function arp(freqs, step, dur, type, vol) {
    freqs.forEach(function (f, i) { tone(f, f, dur, type, vol, i * step); });
  }

  /* v4.18 SFX upgrade: WebAudio synth, isometric-fantasy palette, modest volume.
     High-frequency vfx events intentionally stay silent. Mute button gates all. */
  function playSfx(evType) {
    if (!soundEnabled) return;
    if (evType === "slash_arc") { tone(880, 220, 0.10, "sawtooth", 0.028); tone(1560, 620, 0.07, "triangle", 0.02); }
    else if (evType === "block_spark") { tone(1320, 1180, 0.09, "square", 0.026); tone(1980, 1760, 0.06, "triangle", 0.018, 0.015); }
    else if (evType === "party_join" || evType === "rescue") arp([523, 659, 784, 1046], 0.07, 0.22, "triangle", 0.04);
    else if (evType === "shockwave") { tone(160, 45, 0.28, "sine", 0.07); tone(90, 40, 0.3, "triangle", 0.05, 0.02); }
    else if (evType === "fear_roar") { tone(196, 65, 0.42, "sawtooth", 0.045); tone(98, 49, 0.45, "sawtooth", 0.04, 0.03); }
    else if (evType === "level_pick") arp([659, 880, 1174], 0.05, 0.16, "triangle", 0.04);
    else if (evType === "summon") {
      tone(130, 261, 1.05, "sine", 0.045);
      arp([523, 659, 784, 1046, 1318], 0.13, 0.5, "triangle", 0.032);
      tone(2093, 2093, 0.55, "sine", 0.016, 0.55);
    }
    else if (evType === "dialogue_next") tone(740, 880, 0.055, "sine", 0.016);
    else if (evType === "chest_open") { tone(220, 165, 0.16, "triangle", 0.045); arp([1046, 1318, 1568, 2093], 0.06, 0.3, "triangle", 0.03); }
    else if (evType === "relic_pick") arp([784, 1046, 1318, 1568], 0.06, 0.26, "triangle", 0.04);
    else if (evType === "boss_intro") { tone(65, 49, 0.7, "sine", 0.07); tone(98, 73, 0.6, "sawtooth", 0.035, 0.08); tone(65, 49, 0.7, "sine", 0.06, 0.42); }
    else if (evType === "dispel_wave") { tone(880, 1760, 0.28, "sine", 0.03); tone(1320, 2093, 0.24, "triangle", 0.02, 0.05); }
    else if (evType === "sky_web_canopy") tone(1200, 300, 0.32, "sawtooth", 0.022);
  }

  function syncHeroTray(heroes) {
    var key = heroes.map(function (h) { return h.id; }).join(",");
    if (key === renderedHeroIds) return;
    renderedHeroIds = key;

    refs.heroTray.innerHTML = "";
    refs.heroTray.style.gridTemplateColumns = "repeat(" + Math.max(1, heroes.length) + ", minmax(0, 146px))";
    refs.heroCards = {};

    heroes.forEach(function (h) {
      var def = VK.Balance.HERO_DEFS[h.id];
      var pMeta = (manifestRef && manifestRef.portraits && def) ? manifestRef.portraits[def.portraitKey] : null;
      var portraitSrc = pMeta ? ((window.VK_ASSET_DATA && window.VK_ASSET_DATA[pMeta.file]) || pMeta.file) : "";
      var card = document.createElement("div");
      card.className = "vk-hero-card";
      card.innerHTML =
        '<div class="vk-portrait-wrap">' +
          '<img class="vk-portrait" src="' + portraitSrc + '" alt="' + tr("hero_" + h.id) + '" />' +
        '</div>' +
        '<div class="vk-hero-meta">' +
          '<div class="vk-hero-name">' + tr("hero_" + h.id) + '</div>' +
          '<div class="vk-bar vk-hp-bar"><div class="vk-bar-fill vk-hp-fill" data-hp="' + h.id + '"></div><div class="vk-shield-fill" data-shield="' + h.id + '"></div></div>' +
          '<div class="vk-bar vk-mp-bar"><div class="vk-bar-fill vk-mp-fill" data-mp="' + h.id + '"></div></div>' +
        '</div>';
      refs.heroTray.appendChild(card);
      refs.heroCards[h.id] = {
        card: card,
        hpFill: card.querySelector("[data-hp]"),
        shieldFill: card.querySelector("[data-shield]"),
        mpFill: card.querySelector("[data-mp]")
      };
    });
  }

  function syncLevelModal(state) {
    if (!refs.levelModal) return;
    if (!state.levelUpOpen || !state.levelUpChoices || !state.levelUpChoices.length) {
      refs.levelModal.classList.remove("on");
      renderedModalKey = "";
      return;
    }
    var key = state.playerLevel + ":" + state.pendingLevels + ":" + ((window.VK && VK.GM && VK.GM.isInfiniteReroll && VK.GM.isInfiniteReroll()) ? "INF" : (state.rerollLeft || 0)) + ":" + state.levelUpChoices.map(function (c) {
      return c.id + "@" + (state.stacks[c.id] || 0);
    }).join(",");
    if (key === renderedModalKey && refs.levelModal.classList.contains("on")) return;
    renderedModalKey = key;

    refs.levelTitle.textContent = tr("level_up") + (state.pendingLevels > 1 ? " (" + state.pendingLevels + " LEFT)" : "");
    refs.levelSub.textContent = "KNIGHT — Choose a skill (LV " + state.playerLevel + ")";
    refs.levelCards.innerHTML = "";

    state.levelUpChoices.forEach(function (u) {
      var st = state.stacks[u.id] || 0;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "vk-card";
      btn.setAttribute("data-upgrade-id", u.id);
      btn.innerHTML =
        '<span class="vk-card-ic">' + (u.ic || "★") + '</span>' +
        '<span class="vk-card-body">' +
          '<div class="vk-card-who">' + (u.heroId === "aria" ? "ARIA" : "KNIGHT") + '</div>' +
          '<div class="vk-card-nm">' + u.label + '</div>' +
          '<div class="vk-card-ds">' + u.ds + '</div>' +
        '</span>' +
        '<span class="vk-card-tag">' + (u.tag || "support").toUpperCase() + '</span>' +
        '<span class="vk-card-stack">' + st + '/' + (u.max || '∞') + '</span>';
      btn.addEventListener("click", function () {
        if (onPickUpgrade) {
          playSfx("level_pick");
          onPickUpgrade(u.id);
        }
      });
      refs.levelCards.appendChild(btn);
    });
    if (refs.rerollBtn) {
      var inf = !!(window.VK && VK.GM && VK.GM.isInfiniteReroll && VK.GM.isInfiniteReroll());
      var left = state.rerollLeft || 0;
      refs.rerollBtn.textContent = inf ? "REROLL (∞)" : ("REROLL (" + left + ")");
      refs.rerollBtn.disabled = !inf && left <= 0;
    }
    refs.levelModal.classList.add("on");
  }

  function init(manifest, pauseCallback, pickUpgradeCallback, rerollCallback) {
    manifestRef = manifest;
    onTogglePause = pauseCallback;
    onPickUpgrade = pickUpgradeCallback;
    onReroll = rerollCallback || null;

    refs.zoneTitle = document.getElementById("vk-zone-title");
    refs.versionTag = document.getElementById("vk-version-tag");
    refs.waveLabel = document.getElementById("vk-wave-label");
    refs.enemyBarBox = document.getElementById("vk-enemy-bar-box");
    refs.enemyName = document.getElementById("vk-enemy-name");
    refs.enemyHpFill = document.getElementById("vk-enemy-hp-fill");
    refs.enemyHpText = document.getElementById("vk-enemy-hp-text");
    refs.lvBadge = document.getElementById("vk-lv-badge");
    refs.xpFill = document.getElementById("vk-xp-fill");
    refs.xpText = document.getElementById("vk-xp-text");
    refs.autoText = document.getElementById("vk-auto-text");
    refs.btnPause = document.getElementById("vk-btn-pause");
    refs.btnSound = document.getElementById("vk-btn-sound");
    refs.heroTray = document.getElementById("vk-hero-tray");
    refs.levelModal = document.getElementById("vk-level-modal");
    refs.levelTitle = document.getElementById("vk-level-title");
    refs.levelSub = document.getElementById("vk-level-sub");
    refs.levelCards = document.getElementById("vk-level-cards");
    refs.rerollBtn = document.getElementById("vk-btn-reroll");

    renderedHeroIds = "";
    renderedModalKey = "";
    if (refs.versionTag) refs.versionTag.textContent = tr("version_tag");
    if (refs.autoText) refs.autoText.textContent = tr("auto_badge");
    refs.btnPause.title = tr("pause_title");
    refs.btnSound.title = tr("sound_title");

    if (!listenersBound) {
      listenersBound = true;
      if (refs.rerollBtn) {
        refs.rerollBtn.addEventListener("click", function () {
          if (onReroll) onReroll();
        });
      }
    refs.btnPause.addEventListener("click", function () {
      if (!onTogglePause) return;
      var paused = onTogglePause();
      refs.btnPause.setAttribute("aria-pressed", String(paused));
      refs.btnPause.classList.toggle("is-active", paused);
      refs.btnPause.innerHTML = paused
        ? '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>'
        : '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';
    });

    refs.btnSound.addEventListener("click", function () {
      soundEnabled = !soundEnabled;
      refs.btnSound.setAttribute("aria-pressed", String(!soundEnabled));
      refs.btnSound.classList.toggle("is-muted", !soundEnabled);
    });
    }
  }

  function update(state) {
    if (!refs.zoneTitle) return;
    refs.zoneTitle.textContent = tr(state.zoneNameKey);

    if (state.phase === "MARCHING") {
      refs.waveLabel.textContent = tr("marching");
      if (refs.enemyBarBox) refs.enemyBarBox.style.opacity = "0.45";
    } else {
      var wave = state.level.waves[state.waveIndex];
      refs.waveLabel.textContent = wave ? tr(wave.labelKey) : "";
      if (refs.enemyBarBox) refs.enemyBarBox.style.opacity = "1";
    }

    var focus = VK.Combat.getActiveFocusEnemy(state);
    if (focus) {
      var pct = Math.max(0, Math.min(100, (focus.hp / focus.maxHp) * 100));
      refs.enemyName.textContent = tr(focus.nameKey || focus.defId) + (focus.isBoss && focus.enraged ? " · ENRAGED" : "");
      refs.enemyName.classList.toggle("is-boss", !!focus.isBoss);
      refs.enemyHpFill.style.width = pct.toFixed(1) + "%";
      refs.enemyHpFill.classList.toggle("is-boss", !!focus.isBoss);
      refs.enemyHpText.textContent = Math.max(0, Math.ceil(focus.hp)) + " / " + focus.maxHp;
    }

    if (refs.lvBadge && refs.xpFill && refs.xpText) {
      refs.lvBadge.textContent = "LV " + state.playerLevel;
      var xpPct = Math.max(0, Math.min(100, (state.xp / Math.max(1, state.xpNeed)) * 100));
      refs.xpFill.style.width = xpPct.toFixed(1) + "%";
      refs.xpText.textContent = Math.floor(state.xp) + " / " + state.xpNeed;
    }

    syncHeroTray(state.heroes);
    state.heroes.forEach(function (h) {
      var ui = refs.heroCards[h.id];
      if (!ui) return;
      ui.card.classList.toggle("is-down", !h.alive);
      var hpPct = Math.max(0, Math.min(100, (h.hp / h.maxHp) * 100));
      ui.hpFill.style.width = hpPct.toFixed(1) + "%";
      if (ui.shieldFill) {
        var shPct = Math.max(0, Math.min(100 - hpPct, ((h.shield || 0) / h.maxHp) * 100));
        ui.shieldFill.style.left = hpPct.toFixed(1) + "%";
        ui.shieldFill.style.width = shPct.toFixed(1) + "%";
        ui.shieldFill.style.display = shPct > 0.1 ? "block" : "none";
      }
      ui.mpFill.style.width = Math.max(0, Math.min(100, (h.mp / h.maxMp) * 100)).toFixed(1) + "%";
    });

    syncLevelModal(state);
  }

  return {
    init: init,
    update: update,
    playSfx: playSfx,
    unlockAudio: ensureAudio
  };
})();
