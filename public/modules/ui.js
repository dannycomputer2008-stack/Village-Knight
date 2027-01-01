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

  function tone(freq, endFreq, dur, type, vol) {
    if (!soundEnabled) return;
    try {
      ensureAudio();
      if (!audioCtx) return;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = type || "triangle";
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), audioCtx.currentTime + dur);
      gain.gain.setValueAtTime(vol || 0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(); osc.stop(audioCtx.currentTime + dur);
    } catch (e) {}
  }

  function playSfx(evType) {
    if (!soundEnabled) return;
    if (evType === "slash_arc") tone(420, 140, 0.09, "sawtooth", 0.045);
    else if (evType === "block_spark") tone(820, 560, 0.11, "square", 0.04);
    else if (evType === "party_join") tone(523, 880, 0.28, "triangle", 0.06);
    else if (evType === "shockwave") tone(140, 48, 0.24, "square", 0.06);
    else if (evType === "fear_roar") tone(180, 62, 0.34, "sawtooth", 0.055);
    else if (evType === "level_pick") tone(587, 880, 0.18, "triangle", 0.06);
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
      var pMeta = manifestRef.portraits[def.portraitKey];
      var card = document.createElement("div");
      card.className = "vk-hero-card";
      card.innerHTML =
        '<div class="vk-portrait-wrap">' +
          '<img class="vk-portrait" src="' + pMeta.file + '" alt="' + tr("hero_" + h.id) + '" />' +
        '</div>' +
        '<div class="vk-hero-meta">' +
          '<div class="vk-hero-name">' + tr("hero_" + h.id) + '</div>' +
          '<div class="vk-bar vk-hp-bar"><div class="vk-bar-fill vk-hp-fill" data-hp="' + h.id + '"></div></div>' +
          '<div class="vk-bar vk-mp-bar"><div class="vk-bar-fill vk-mp-fill" data-mp="' + h.id + '"></div></div>' +
        '</div>';
      refs.heroTray.appendChild(card);
      refs.heroCards[h.id] = {
        card: card,
        hpFill: card.querySelector("[data-hp]"),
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
      ui.hpFill.style.width = Math.max(0, Math.min(100, (h.hp / h.maxHp) * 100)).toFixed(1) + "%";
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
