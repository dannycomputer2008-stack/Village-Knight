/* Village Knight - Data-driven Zone bootstrap + v4.5 Story Flow */
(function () {
  "use strict";

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("Failed to load image: " + src)); };
      img.src = (window.VK_ASSET_DATA && window.VK_ASSET_DATA[src]) || src;
    });
  }

  function start() {
    var params = new URLSearchParams(window.location.search);
    var levelId = params.get("level") || VK.Levels.defaultId;
    var levelDef = VK.Levels.get(levelId);
    var previewMode = params.get("preview") === "boss";
    var startWave = previewMode ? (levelDef.waves.length - 1) : 0;

    fetch("assets/manifest.json")
      .then(function (res) {
        if (!res.ok) throw new Error("Failed to load assets/manifest.json (" + res.status + ")");
        return res.json();
      })
      .then(function (manifest) {
        var spriteKeys = Object.keys(manifest.sprites);
        var bgSrc = levelDef.bgFile || levelDef.backgroundFile || manifest.background.file;
        var forestDef = VK.Levels.get("forest");
        var forestBgSrc = forestDef ? (forestDef.backgroundFile || forestDef.bgFile) : bgSrc;
        var loads = [loadImage(bgSrc), loadImage(forestBgSrc)].concat(
          spriteKeys.map(function (k) { return loadImage(manifest.sprites[k].file); })
        );
        return Promise.all(loads).then(function (images) {
          var bgMap = {};
          bgMap[levelId] = images[0];
          bgMap["forest"] = images[1];
          var spriteMap = {};
          spriteKeys.forEach(function (k, idx) { spriteMap[k] = images[idx + 2]; });
          return { manifest: manifest, bgImg: images[0], bgMap: bgMap, spriteMap: spriteMap };
        });
      })
      .then(function (assets) {
        var canvas = document.getElementById("vk-canvas");
        var ctx = canvas.getContext("2d");
        var titleEl = document.getElementById("vk-title-screen");
        var playBtn = document.getElementById("vk-btn-play");
        var endingEl = document.getElementById("vk-ending-screen");
        var replayBtn = document.getElementById("vk-btn-replay");
        var topHud = document.querySelector(".vk-top-hud");
        var botHud = document.querySelector(".vk-bottom-hud");

        var state = VK.Combat.createState(startWave, 20261231, previewMode, levelId);
        var appPhase = previewMode ? "PLAYING" : "TITLE"; // TITLE | OPENING | PLAYING | REVIVE | ENDING
        var bossIntroDone = false;
        var rescueStoryDone = false;
        var crossfadeT = 0; // >0 smoothly crossfades palace -> village road (no black flash!)
        var entryWalkT = 0; // Knight walks naturally in from left on level start

        var palaceCanvas = document.createElement("canvas");
        palaceCanvas.width = levelDef.canvasW;
        palaceCanvas.height = levelDef.canvasH;
        var pctx = palaceCanvas.getContext("2d");

        function setHudVisible(show) {
          if (topHud) topHud.style.opacity = show ? "1" : "0";
          if (botHud) botHud.style.opacity = show ? "1" : "0";
        }

        function beginRevive() {
          var waveNum = state.waveIndex + 1;
          var totalWaves = levelDef.waves.length;
          var mapName = (levelId === "forest") ? "Forest" : "Village";
          var statsText = mapName + " — Wave " + waveNum + " / " + totalWaves +
            " · Kills: " + state.killsInZone +
            " · Lv " + state.playerLevel +
            " · Time: " + state.elapsed.toFixed(1) + "s";
          var killerId = state.lastHitEnemyDefId || (levelId === "forest" ? "boss_spider_queen" : "boss_ogre_king");
          var reviveScene = VK.StoryData.buildReviveScene(statsText, killerId);
          appPhase = "REVIVE";
          if (endingEl) endingEl.classList.remove("on");
          state.levelUpOpen = false;
          state.pendingLevels = 0;
          state.levelUpChoices = [];
          if (VK.UI && VK.UI.update) VK.UI.update(state);
          setHudVisible(false);
          VK.Story.startScene(reviveScene, function () {
            resetRun(false, true);
          });
        }

        function enterForest(preserveParty) {
          var prevKnight = preserveParty ? (state.heroes.find(function (h) { return h.id === "knight"; }) || state.heroes[0]) : null;
          var prevLevel = preserveParty ? state.playerLevel : 1;
          var prevXp = preserveParty ? state.xp : 0;
          var prevXpNeed = preserveParty ? state.xpNeed : 30;
          var prevStacks = preserveParty ? Object.assign({}, state.stacks) : {};
          var prevKills = preserveParty ? state.killsInZone : 0;

          levelId = "forest";
          levelDef = VK.Levels.get("forest");
          if (titleEl) titleEl.classList.remove("on");
          setHudVisible(true);
          bossIntroDone = false;
          rescueStoryDone = false;
          crossfadeT = 0;
          entryWalkT = 0;
          state = VK.Combat.createState(0, 20261232, false, "forest");
          if (prevKnight) {
            state.playerLevel = prevLevel;
            state.xp = prevXp;
            state.xpNeed = prevXpNeed;
            state.stacks = prevStacks;
            var fk = state.heroes[0];
            if (fk) {
              fk.maxHp = prevKnight.maxHp;
              fk.hp = prevKnight.maxHp;
              fk.armor = prevKnight.armor;
              fk.defMelee = prevKnight.defMelee;
              fk.defRanged = prevKnight.defRanged;
              fk.defAoe = prevKnight.defAoe;
              fk.blockChance = prevKnight.blockChance;
            }
          }
          VK.Render.setLevel(levelDef, assets.bgMap["forest"] || assets.bgImg);
          appPhase = "PLAYING";
          setHudVisible(true);
          VK.UI.update(state);
        }

        function resetRun(toTitle, skipOpening) {
          levelId = params.get("level") || VK.Levels.defaultId;
          levelDef = VK.Levels.get(levelId);
          state = VK.Combat.createState(startWave, 20261231, previewMode, levelId);
          if (VK.Relics) VK.Relics.reset();
          var endSub = document.querySelector(".vk-ending-sub");
          if (endSub) endSub.textContent = "Forest Complete — Next: The Murky Swamp";
          bossIntroDone = false;
          rescueStoryDone = false;
          crossfadeT = 0;
          entryWalkT = 0;
          if (endingEl) endingEl.classList.remove("on");
          VK.Render.init(canvas, assets.manifest, assets.bgImg, assets.spriteMap, levelDef);
          VK.UI.init(assets.manifest, function () {
            state.paused = !state.paused;
            return state.paused;
          }, function (upgradeId) {
            VK.Combat.pickUpgrade(state, upgradeId);
            VK.UI.update(state);
          }, function () {
            if (VK.Combat.rerollUpgrades(state)) {
              VK.UI.update(state);
            }
          });
          if (toTitle) {
            appPhase = "TITLE";
            if (titleEl) titleEl.classList.add("on");
            setHudVisible(false);
          } else if (skipOpening) {
            VK.Story.drawPalaceScene(pctx, levelDef.canvasW, levelDef.canvasH);
            appPhase = "PLAYING";
            crossfadeT = 0.65;
            entryWalkT = 0.85;
            setHudVisible(true);
            VK.UI.update(state);
          } else {
            beginOpening();
          }
        }

        function beginOpening() {
          appPhase = "OPENING";
          if (titleEl) titleEl.classList.remove("on");
          if (endingEl) endingEl.classList.remove("on");
          setHudVisible(false);
          VK.Story.startScene("opening_palace", function () {
            // Snapshot final palace hall frame for smooth crossfade into Village road (zero black cut!)
            VK.Story.drawPalaceScene(pctx, levelDef.canvasW, levelDef.canvasH);
            appPhase = "PLAYING";
            crossfadeT = 0.65;
            entryWalkT = 0.85;
            setHudVisible(true);
            VK.UI.update(state);
          });
        }

        VK.Render.init(canvas, assets.manifest, assets.bgImg, assets.spriteMap, levelDef);
        VK.Story.init(assets.manifest, assets.spriteMap);
        if (VK.Relics) VK.Relics.init();
        VK.UI.init(assets.manifest, function () {
          state.paused = !state.paused;
          return state.paused;
        }, function (upgradeId) {
          VK.Combat.pickUpgrade(state, upgradeId);
          VK.UI.update(state);
        }, function () {
          if (VK.Combat.rerollUpgrades(state)) {
            VK.UI.update(state);
          }
        });

        if (previewMode) {
          if (titleEl) titleEl.classList.remove("on");
          setHudVisible(true);
        } else {
          setHudVisible(false);
        }

        if (playBtn) {
          playBtn.addEventListener("click", function () {
            if (window.VK && VK.UI && VK.UI.unlockAudio) VK.UI.unlockAudio();
            beginOpening();
          });
        }
        if (replayBtn) {
          replayBtn.addEventListener("click", function () {
            if (window.VK && VK.UI && VK.UI.unlockAudio) VK.UI.unlockAudio();
            resetRun(false);
          });
        }

        function stepFrame(dt) {
          if (appPhase === "TITLE") {
            VK.Story.update(dt);
            VK.Story.drawPalaceScene(ctx, levelDef.canvasW, levelDef.canvasH);
            return;
          }

          if (appPhase === "OPENING" || appPhase === "REVIVE") {
            VK.Story.update(dt);
            VK.Story.drawPalaceScene(ctx, levelDef.canvasW, levelDef.canvasH);
            return;
          }

          if (appPhase === "CHEST") {
            VK.Relics.update(dt);
            VK.Render.render(state, 0.001);
            VK.Relics.drawChest(ctx);
            return;
          }

          if (appPhase === "ENDING") {
            VK.Render.render(state, dt);
            return;
          }

          // appPhase === "PLAYING"
          if (VK.Story.isActive()) {
            VK.Story.update(dt);
            VK.Render.render(state, 0.001);
            VK.UI.update(state);
            return;
          }

          // Trigger Boss pre-battle dialogue once when Ogre King wave starts
          if (!bossIntroDone && state.waveIndex === levelDef.waves.length - 1 && state.phase === "COMBAT" && state.enemies.some(function (e) { return e.isBoss && e.alive; })) {
            bossIntroDone = true;
            if (VK.UI && VK.UI.playSfx) VK.UI.playSfx("boss_intro");
            var introId = (levelId === "forest") ? "forest_boss_intro" : "zone1_boss_intro";
            VK.Story.startScene(introId, function () {
              // Resume boss battle immediately
            });
            VK.Render.render(state, 0.001);
            VK.UI.update(state);
            return;
          }

          // Smooth Knight walk-in from left after seamless opening crossfade
          if (entryWalkT > 0) {
            entryWalkT = Math.max(0, entryWalkT - dt);
            var k = state.heroes[0];
            if (k) {
              var eRatio = 1 - entryWalkT / 0.85;
              k.x = Math.round(-36 + (k.baseX + 36) * eRatio);
            }
          }

          // Advance combat; pause right before auto-VICTORY timer finishes to play Rescue -> Forest dialogues
          if (!rescueStoryDone && state.phase === "RESCUE") {
            rescueStoryDone = true;
            // v4.7: Hide all defeated enemies/Boss corpses cleanly before rescue dialogue
            state.enemies = [];
            state.vfxEvents = [];
            if (VK.VFX && VK.VFX.clearPools) VK.VFX.clearPools();
            state.cageRescued = true;
            var kHero = state.heroes.find(function (h) { return h.id === "knight"; }) || state.heroes[0];
            var aHero = state.heroes.find(function (h) { return h.id === "aria"; });
            if (kHero) {
              kHero.animState = "idle";
              kHero.animTimer = 0;
              kHero.blockTimer = 0;
              kHero.hitFlash = 0;
              kHero.squash = 0;
              kHero.shakeX = 0;
              kHero.flipX = false;
              kHero.x = 186;
              kHero.y = 768;
            }
            if (aHero) {
              aHero.alive = true;
              aHero.animState = "idle";
              aHero.animTimer = 0;
              aHero.blockTimer = 0;
              aHero.hitFlash = 0;
              aHero.squash = 0;
              aHero.shakeX = 0;
              aHero.flipX = true;
              aHero.x = 356;
              aHero.y = 768;
            }
            if (levelId === "forest") {
              // Position Knight (left), Sylva (right facing left), Aria (behind left)
              var sHero = state.heroes.find(function (h) { return h.id === "sylva"; });
              if (sHero) {
                sHero.alive = true; sHero.animState = "idle"; sHero.flipX = true;
                sHero.hitFlash = 0; sHero.squash = 0; sHero.shakeX = 0;
                sHero.x = 362; sHero.y = 772;
              }
              if (aHero) { aHero.x = 104; aHero.y = 782; aHero.flipX = false; }
              if (kHero) { kHero.x = 196; kHero.y = 772; kHero.flipX = false; }
              VK.Story.startScene("forest_rescue_sylva", function () {
                appPhase = "CHEST";
                VK.Relics.startChestSequence(["knight", "aria", "sylva"], function () {
                  appPhase = "PLAYING";
                  VK.Story.startScene("forest_to_swamp", function () {
                    appPhase = "ENDING";
                    state.phase = "VICTORY";
                    state.victory = true;
                    var endSub = document.querySelector(".vk-ending-sub");
                    if (endSub) endSub.textContent = "Forest Complete — Next: The Murky Swamp";
                    if (endingEl) endingEl.classList.add("on");
                  });
                });
              });
            } else {
              VK.Story.startScene("zone1_rescue_aria", function () {
                appPhase = "CHEST";
                VK.Relics.startChestSequence(["knight", "aria"], function () {
                  appPhase = "PLAYING";
                  VK.Story.startScene("zone1_to_forest", function () {
                    enterForest(true);
                  });
                });
              });
            }
            VK.Render.render(state, 0.001);
            VK.UI.update(state);
            return;
          }

          VK.Combat.step(state, dt);
          if (state.defeat) {
            beginRevive();
            return;
          }
          VK.Render.render(state, dt);
          VK.UI.update(state);

          // Overlay smooth crossfade from palace hall snapshot -> live Village road
          if (crossfadeT > 0) {
            crossfadeT = Math.max(0, crossfadeT - dt);
            var alpha = Math.max(0, Math.min(1, crossfadeT / 0.65));
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.drawImage(palaceCanvas, 0, 0);
            ctx.restore();
          }
        }

        function gmJumpLevel(targetId) {
          if (targetId === "forest") {
            enterForest(false);
            return;
          }
          levelId = targetId;
          levelDef = VK.Levels.get(targetId);
          if (titleEl) titleEl.classList.remove("on");
          setHudVisible(true);
          bossIntroDone = false;
          rescueStoryDone = false;
          crossfadeT = 0;
          entryWalkT = 0;
          state = VK.Combat.createState(0, 20261231, false, targetId);
          if (VK.Render && VK.Render.setLevel) VK.Render.setLevel(levelDef, assets.bgMap[targetId] || assets.bgImg);
          appPhase = "PLAYING";
          VK.UI.update(state);
        }

        if (VK.GM && VK.GM.init) {
          VK.GM.init({
            jumpLevel: gmJumpLevel,
            levelUp: function () {
              state.pendingLevels = (state.pendingLevels || 0) + 10;
              state.playerLevel += 10;
              VK.Combat.openLevelUpModal(state);
              VK.UI.update(state);
            },
            killAll: function () {
              VK.Combat.killAllEnemies(state);
              VK.UI.update(state);
            },
            onFlagChange: function () {
              VK.UI.update(state);
            }
          });
        }

        window.__VK_SLICE__ = {
          ready: true,
          getState: function () { return state; },
          getManifest: function () { return assets.manifest; },
          getAppPhase: function () { return appPhase; },
          getStoryInfo: function () { return VK.Story.getActiveInfo(); },
          rerollUpgrades: function () {
            var ok = VK.Combat.rerollUpgrades(state);
            VK.UI.update(state);
            return ok;
          },
          pickUpgrade: function (id) {
            var ok = VK.Combat.pickUpgrade(state, id);
            VK.UI.update(state);
            return ok;
          },
          stepFrame: stepFrame,
          beginOpening: beginOpening,
          enterForest: enterForest,
          triggerTestDefeat: function () {
            var k = state.heroes[0];
            var boss = state.enemies.find(function (e) { return e.isBoss; });
            state.lastHitEnemyDefId = boss ? boss.defId : (levelId === "forest" ? "boss_spider_queen" : "boss_ogre_king");
            if (k) { k.hp = 0; k.alive = false; }
            state.defeat = true;
            state.phase = "DEFEAT";
            beginRevive();
          }
        };

        var lastTime = performance.now();
        function loop(now) {
          requestAnimationFrame(loop); // v4.18: queue next frame first so one bad frame never freezes the game
          var dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
          lastTime = now;
          try { stepFrame(dt); } catch (err) { console.error("[Village Knight frame error]", err); }
        }
        requestAnimationFrame(loop);
      })
      .catch(function (err) {
        console.error("[Village Knight Slice Error]", err);
        window.__VK_SLICE__ = { ready: false, error: String(err) };
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
