/* VK.Render - Clean sprite/background renderer (v4.2)
 * All particles/trails/rings/cracks/floating text/hit-flash/screenShake delegated to VK.VFX.
 * Zero Zone 1 hardcoding: reads background, canvas size, cage prop, and walk frames from level def.
 */
window.VK = window.VK || {};

VK.Render = (function () {
  "use strict";

  var ctx = null;
  var canvas = null;
  var bgImage = null;
  var manifest = null;
  var sprites = {};
  var flashCache = {};
  var levelRef = null;

  function tr(key) {
    return window.VK && VK.I18N ? VK.I18N.t(key) : key;
  }

  function resolveSpriteKey(baseKey, unit, state) {
    if (!unit || !unit.alive) {
      return sprites[baseKey + "_idle"] ? baseKey + "_idle" : baseKey;
    }
    if (
      state &&
      state.phase === "MARCHING" &&
      unit.role === "Tank" &&
      levelRef &&
      levelRef.assetKeys &&
      levelRef.assetKeys.walkFrames &&
      levelRef.assetKeys.walkFrames.length === 4 &&
      sprites[levelRef.assetKeys.walkFrames[0]]
    ) {
      var idx = Math.floor(state.elapsed * 8.5) % 4;
      return levelRef.assetKeys.walkFrames[idx];
    }
    if (
      state &&
      state.phase === "MARCHING" &&
      unit.id === "aria" &&
      sprites["hero_aria_walk1"]
    ) {
      var aidx = (Math.floor(state.elapsed * 8.5) + 1) % 4;
      var ak = "hero_aria_walk" + (aidx + 1);
      if (sprites[ak]) return ak;
    }
    if (unit.role === "Tank" && unit.blockTimer > 0 && sprites[baseKey + "_block"]) {
      return baseKey + "_block";
    }
    if (unit.defId === "boss_spider_queen" && unit.skillPoseTimer > 0 && unit.skillPose) {
      var pk = baseKey + "_" + unit.skillPose;
      if (sprites[pk]) return pk;
    }
    var enrSuf = (unit.isBoss && unit.enraged) ? "_enraged" : "";
    if (unit.animState !== "attack") {
      if (enrSuf && sprites[baseKey + "_idle" + enrSuf]) return baseKey + "_idle" + enrSuf;
      return sprites[baseKey + "_idle"] ? baseKey + "_idle" : baseKey;
    }
    if (unit.defId === "boss_spider_queen" && unit.skillPose && sprites[baseKey + "_" + unit.skillPose]) {
      return baseKey + "_" + unit.skillPose;
    }
    var t = unit.animTimer / Math.max(0.01, unit.animDuration);
    if (unit.isBoss) {
      if (t < 0.42) {
        if (enrSuf && sprites[baseKey + "_windup" + enrSuf]) return baseKey + "_windup" + enrSuf;
        if (sprites[baseKey + "_windup"]) return baseKey + "_windup";
      }
      if (t < 0.85) {
        if (enrSuf && sprites[baseKey + "_slam" + enrSuf]) return baseKey + "_slam" + enrSuf;
        if (sprites[baseKey + "_slam"]) return baseKey + "_slam";
      }
      if (enrSuf && sprites[baseKey + "_idle" + enrSuf]) return baseKey + "_idle" + enrSuf;
      return sprites[baseKey + "_idle"] ? baseKey + "_idle" : baseKey;
    }
    var atkKey = baseKey + "_atk";
    var idleKey = baseKey + "_idle";
    if (t < 0.74 && sprites[atkKey]) return atkKey;
    return sprites[idleKey] ? idleKey : baseKey;
  }

  function lookupSpriteKey(baseKey, preferAtk) {
    if (preferAtk && sprites[baseKey + "_atk"]) return baseKey + "_atk";
    return sprites[baseKey + "_idle"] ? baseKey + "_idle" : baseKey;
  }

  function init(targetCanvas, loadedManifest, loadedBg, loadedSprites, levelDef) {
    levelRef = levelDef || VK.Levels.get();
    canvas = targetCanvas;
    ctx = canvas.getContext("2d");
    canvas.width = levelRef.canvasW;
    canvas.height = levelRef.canvasH;
    ctx.imageSmoothingEnabled = false;

    manifest = loadedManifest;
    bgImage = loadedBg;
    sprites = loadedSprites;

    var flashColor = VK.VFX ? VK.VFX.HIT_FLASH_COLOR : "#ffe8bd";
    flashCache = {};
    Object.keys(sprites).forEach(function (key) {
      var img = sprites[key];
      var off = document.createElement("canvas");
      off.width = img.width;
      off.height = img.height;
      var octx = off.getContext("2d");
      octx.imageSmoothingEnabled = false;
      octx.drawImage(img, 0, 0);
      octx.globalCompositeOperation = "source-in";
      octx.fillStyle = flashColor;
      octx.fillRect(0, 0, off.width, off.height);
      flashCache[key] = off;
    });

    if (VK.VFX) VK.VFX.init(levelRef, sprites, lookupSpriteKey);
  }

  function getStaffTipWorld(unit, state) {
    if (!unit || !manifest) return null;
    var activeKey = resolveSpriteKey(unit.spriteKey, unit, state);
    var meta = manifest.sprites[activeKey];
    if (!meta || !meta.staff_tip) return null;
    var sc = unit.renderScale || 1.5;
    return {
      x: unit.x + meta.staff_tip.dx_from_anchor * sc,
      y: unit.y + meta.staff_tip.dy_from_anchor * sc
    };
  }

  function drawScrollingBackground(cameraX) {
    var w = levelRef.canvasW;
    var h = levelRef.canvasH;
    var maxCam = Math.max(0, bgImage.width - w);
    var sx = Math.max(0, Math.min(maxCam, Math.round(cameraX)));
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(bgImage, sx, 0, w, h, 0, 0, w, h);
  }

  function drawGroundShadow(x, y, rx, ry, alpha) {
    ctx.save();
    ctx.fillStyle = "rgba(18, 13, 24, " + alpha.toFixed(3) + ")";
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* v4.19: Sylva wrapped in a spider-silk cocoon hanging mid-air behind the
   * Spider Queen (forest only). Normal hero size, face visible, gentle sway.
   * Silk is code-drawn; no new assets. */
  function drawCocoonProp(state) {
    if (state.cageRescued) return;
    var screenX = Math.round(state.cageWorldX - state.cameraX);
    if (screenX < -140 || screenX > state.level.canvasW + 140) return;
    var meta = manifest.sprites["hero_sylva_idle"];
    var img = sprites["hero_sylva_idle"];
    if (!meta || !img) return;

    var gy = state.cageGroundY;              // 760: ground line under the boss clearing
    var feetY = gy - 180;                    // hanging in mid-air, feet well above ground
    var pivotY = gy - 450;                   // thread anchor up in the branches
    var sc = 1.56;                           // Sylva's normal in-party renderScale
    var dw = Math.round(meta.width * sc);
    var dh = Math.round(meta.height * sc);
    var tilt = Math.sin(state.elapsed * 1.6) * 0.05;
    var ly = feetY - pivotY;                 // local feet Y below pivot

    ctx.save();
    ctx.translate(screenX, pivotY);
    ctx.rotate(tilt);

    // Thin silk thread from the branches down to the cocoon
    ctx.strokeStyle = "rgba(240, 244, 248, 0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -pivotY);
    ctx.lineTo(0, ly - dh + 6);
    ctx.stroke();
    ctx.strokeStyle = "rgba(190, 200, 214, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(2, -pivotY);
    ctx.lineTo(2, ly - dh + 10);
    ctx.stroke();

    var cx = 0;
    var bodyCy = ly - dh * 0.42;
    // Silk bundle behind her body
    ctx.fillStyle = "rgba(238, 242, 246, 0.92)";
    ctx.beginPath();
    ctx.ellipse(cx, bodyCy, dw * 0.58, dh * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(205, 214, 226, 0.85)";
    ctx.beginPath();
    ctx.ellipse(cx, ly - dh * 0.16, dw * 0.50, dh * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sylva at normal size, fully opaque so her face reads clearly
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, Math.round(-dw * (meta.anchor_x / meta.width)),
      Math.round(ly - dh * ((meta.anchor_y + 1) / meta.height)), dw, dh);

    // Silk strands wrapped over torso and legs (face left clear)
    ctx.strokeStyle = "rgba(246, 249, 252, 0.95)";
    ctx.lineCap = "round";
    var bands = [0.62, 0.50, 0.38, 0.26, 0.15];
    for (var i = 0; i < bands.length; i++) {
      var byy = ly - dh * bands[i];
      ctx.lineWidth = 7 - i * 0.6;
      ctx.beginPath();
      ctx.moveTo(cx - dw * 0.52, byy + 4);
      ctx.quadraticCurveTo(cx, byy + dh * 0.10, cx + dw * 0.52, byy - 3);
      ctx.stroke();
    }
    // Diagonal cross-strands binding her in
    ctx.strokeStyle = "rgba(228, 235, 242, 0.9)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - dw * 0.48, ly - dh * 0.66);
    ctx.lineTo(cx + dw * 0.44, ly - dh * 0.20);
    ctx.moveTo(cx + dw * 0.48, ly - dh * 0.62);
    ctx.lineTo(cx - dw * 0.42, ly - dh * 0.16);
    ctx.stroke();
    // Cocoon tip below her feet
    ctx.fillStyle = "rgba(238, 242, 246, 0.95)";
    ctx.beginPath();
    ctx.ellipse(cx, ly + 4, dw * 0.34, dh * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // HELP bubble above her head, following the sway
    var headX = Math.round(screenX + Math.sin(tilt) * (feetY - dh - pivotY));
    var bob = Math.sin(state.elapsed * 5.2) * 3.0;
    var bx = headX;
    var by = Math.round(feetY - dh - 24 + bob);
    var label = tr((state.level.dialogs && state.level.dialogs.cageHelpKey) || "cage_help");
    ctx.save();
    ctx.font = "900 13px 'Trebuchet MS', sans-serif";
    var tw = Math.max(58, ctx.measureText(label).width + 18);
    var th = 26;
    ctx.fillStyle = "#fff6e0";
    ctx.strokeStyle = "#18131c";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx - tw / 2, by - th / 2, tw, th, 6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx - 5, by + th / 2 - 1);
    ctx.lineTo(bx + 5, by + th / 2 - 1);
    ctx.lineTo(bx, by + th / 2 + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#c9382c";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, bx, by + 1);
    ctx.restore();
  }

  /* Iron cage nailed directly onto cobblestones — NO floating oval shadow */
  function drawCageProp(state) {
    if (state.level.rescueStyle === "cocoon") { drawCocoonProp(state); return; }
    var propKey = state.level.cagePropKey;
    if (state.cageRescued || !propKey || !sprites[propKey]) return;
    var screenX = Math.round(state.cageWorldX - state.cameraX);
    if (screenX < -140 || screenX > state.level.canvasW + 140) return;

    var meta = manifest.sprites[propKey];
    var img = sprites[propKey];
    var sc = 1.18;
    var dw = Math.round(meta.width * sc);
    var dh = Math.round(meta.height * sc);
    var gy = state.cageGroundY;

    var drawX = Math.round(screenX - dw * (meta.anchor_x / meta.width));
    var drawY = Math.round(gy - dh * ((meta.anchor_y + 1) / meta.height));

    // Subtle 1-2px dark contact crease strictly along wooden base edge
    ctx.save();
    ctx.fillStyle = "rgba(14, 10, 8, 0.45)";
    ctx.fillRect(drawX + Math.round(dw * 0.10), gy - 1, Math.round(dw * 0.80), 2);
    ctx.restore();

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, drawX, drawY, dw, dh);
    ctx.restore();

    var bob = Math.sin(state.elapsed * 5.2) * 3.0;
    var bx = Math.round(screenX);
    var by = Math.round(gy - dh - 22 + bob);
    var label = tr((state.level.dialogs && state.level.dialogs.cageHelpKey) || "cage_help");
    ctx.save();
    ctx.font = "900 13px 'Trebuchet MS', sans-serif";
    var tw = Math.max(58, ctx.measureText(label).width + 18);
    var th = 26;
    ctx.fillStyle = "#fff6e0";
    ctx.strokeStyle = "#18131c";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx - tw / 2, by - th / 2, tw, th, 6);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx - 5, by + th / 2 - 1);
    ctx.lineTo(bx + 5, by + th / 2 - 1);
    ctx.lineTo(bx, by + th / 2 + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#c9382c";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, bx, by + 1);
    ctx.restore();
  }

  function drawUnit(unit, state) {
    if (!unit.alive && unit.deathFade <= 0.02) return;
    var activeKey = resolveSpriteKey(unit.spriteKey, unit, state);
    var meta = manifest.sprites[activeKey];
    var img = sprites[activeKey];
    if (!meta || !img) return;

    var scale = unit.renderScale || 1.5;
    var drawW = Math.round(meta.width * scale);
    var drawH = Math.round(meta.height * scale);

    var breath = Math.sin(unit.breathPhase) * (state.phase === 'MARCHING' && unit.role === 'Tank' ? 0.008 : 0.020);
    var sq = unit.squash || 0;
    var sx = 1 + sq * 0.9 - breath * 0.4;
    var sy = 1 - sq * 0.85 + breath;

    var tilt = 0;
    var hopY = 0;
    var diveX = 0;
    var ccJitter = 0;

    if ((unit.stunTimer > 0 || unit.fearTimer > 0) && unit.team === "hero") {
      ccJitter = Math.sin(state.elapsed * 42) * 2.5;
    }

    if (state.phase === "MARCHING" && unit.team === "hero") {
      tilt = 0.015;
    } else if (unit.blockTimer > 0 && unit.role === "Tank") {
      diveX = -4;
    } else if (unit.alive && unit.animState === "attack") {
      var at = Math.min(1, unit.animTimer / Math.max(0.01, unit.animDuration));
      if (unit.isBoss) {
        tilt = at < 0.42 ? 0.04 : -0.11 * Math.sin(((at - 0.42) / 0.58) * Math.PI);
      } else if (unit.defId === "mob_rooster") {
        hopY = -Math.sin(at * Math.PI) * 22;
        tilt = -0.14 * Math.sin(at * Math.PI);
      } else if (unit.defId === "mob_cow") {
        diveX = -12 * Math.sin(at * Math.PI);
        tilt = -0.10 * Math.sin(at * Math.PI);
      } else if (unit.defId === "mob_scarecrow") {
        tilt = -0.05 * Math.sin(at * Math.PI);
      } else if (unit.role === "Tank") {
        tilt = 0.11 * Math.sin(at * Math.PI);
      }
    }

    if (VK.VFX) VK.VFX.renderUnitUnderlay(ctx, unit, state, drawH);

    var footX = Math.round(unit.x + diveX + ccJitter + (unit.shakeX || 0));
    var footY = Math.round(unit.y);
    var alpha = unit.alive ? 1 : unit.deathFade;


    drawGroundShadow(footX, footY + 2, drawW * (unit.isBoss ? 0.34 : 0.32), unit.isBoss ? 14 : 9, 0.46 * alpha);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(footX, footY + hopY);
    if (tilt !== 0) ctx.rotate(tilt);
    ctx.scale(unit.flipX ? -sx : sx, sy);

    var drawX = Math.round(-drawW * (meta.anchor_x / meta.width));
    var drawY = Math.round(-drawH * ((meta.anchor_y + 1) / meta.height));

    ctx.imageSmoothingEnabled = false;
    if (unit.isMiniOgre && unit.alive) ctx.filter = 'hue-rotate(-18deg) saturate(1.12)';
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    if (unit.isMiniOgre) ctx.filter = 'none';

    if (VK.VFX) {
      VK.VFX.drawHitFlash(ctx, flashCache[activeKey], drawX, drawY, drawW, drawH, unit, alpha);
    }
    ctx.restore();

    if (VK.VFX) VK.VFX.renderUnitOverlay(ctx, unit, state, footX, footY, drawH);

    if (unit.alive && unit.team === "enemy" && (!unit.isBoss) && unit.hp < unit.maxHp) {
      var bw = 44, bh = 5;
      var bx = footX - bw / 2, by = footY - drawH - 10;
      ctx.fillStyle = "rgba(18, 12, 22, 0.85)";
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = unit.isMiniOgre ? "#ff9d45" : "#e05348";
      ctx.fillRect(bx, by, Math.max(0, Math.round((unit.hp / unit.maxHp) * bw)), bh);
    }
  }

  /* v4.17: Boss waits in place beside the cage; visible while scrolling in, before boss wave spawns */
  function drawWaitingBoss(state) {
    var level = state.level;
    var bossWave = level.waves[level.waves.length - 1];
    if (!bossWave || !bossWave.isBoss) return;
    if (state.cageRescued || state.phase === "RESCUE" || state.phase === "VICTORY") return;
    if (state.enemies.some(function (e) { return e.isBoss; })) return;
    var bossId = bossWave.enemies[0];
    var def = VK.Balance.ENEMY_DEFS[bossId];
    var key = bossId + "_idle";
    var meta = manifest.sprites[key];
    if (!def || !meta || !sprites[key]) return;
    var screenX = Math.round((bossWave.stopX + level.bossSlot.x) - state.cameraX);
    if (screenX < -220 || screenX > level.canvasW + 220) return;
    var sc = def.renderScale || 1.5;
    var dw = Math.round(meta.width * sc), dh = Math.round(meta.height * sc);
    var bob = Math.sin(state.elapsed * 2.2) * 3;
    var dx = Math.round(screenX - dw * (meta.anchor_x / meta.width));
    var dy = Math.round(level.bossSlot.y - dh * ((meta.anchor_y + 1) / meta.height) + bob);
    drawGroundShadow(screenX, level.bossSlot.y + 2, dw * 0.34, 14, 0.46);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprites[key], dx, dy, dw, dh);
    ctx.restore();
  }

  function render(state, dt) {
    if (!ctx || !bgImage) return;
    if (VK.VFX && !state.paused && !state.levelUpOpen && !state.levelUpPending) VK.VFX.update(dt, state);

    var shake = VK.VFX ? VK.VFX.getShakeOffset(state) : { x: 0, y: 0 };
    ctx.save();
    if (shake.x !== 0 || shake.y !== 0) ctx.translate(shake.x, shake.y);

    drawScrollingBackground(state.cameraX);
    if (VK.VFX) VK.VFX.renderGround(ctx, state);
    drawCageProp(state);
    drawWaitingBoss(state);

    var actors = state.heroes.concat(state.enemies);
    actors.sort(function (a, b) { return a.y - b.y; });
    actors.forEach(function (u) { drawUnit(u, state); });

    if (VK.VFX) VK.VFX.renderForeground(ctx, state, sprites, manifest);
    ctx.restore();
  }

  function setLevel(nextLevelDef, nextBgImage) {
    levelRef = nextLevelDef || levelRef;
    if (nextBgImage) bgImage = nextBgImage;
    if (VK.VFX) VK.VFX.init(levelRef, sprites, lookupSpriteKey);
  }

  return {
    init: init,
    setLevel: setLevel,
    render: render,
    getStaffTipWorld: getStaffTipWorld
  };
})();
