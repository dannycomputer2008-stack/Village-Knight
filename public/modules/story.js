/* VK.Story - Reusable pixel-art story dialogue module & Palace Summoning scene (v4.5) */
window.VK = window.VK || {};

VK.Story = (function () {
  "use strict";

  var refs = {};
  var manifestRef = null;
  var spritesRef = null;
  var activeScene = null;
  var lineIndex = 0;
  var onCompleteCb = null;
  var sceneElapsed = 0;
  var summonElapsed = 0;
  var particles = [];

  function init(manifest, sprites) {
    manifestRef = manifest;
    spritesRef = sprites || {};

    refs.box = document.getElementById("vk-story-box");
    refs.portrait = document.getElementById("vk-story-portrait");
    refs.speaker = document.getElementById("vk-story-speaker");
    refs.text = document.getElementById("vk-story-text");
    refs.skipBtn = document.getElementById("vk-story-skip");
    refs.advanceHint = document.getElementById("vk-story-hint");

    if (refs.box) {
      refs.box.addEventListener("click", function (ev) {
        if (ev.target && ev.target.closest("#vk-story-skip")) return;
        advance();
      });
    }
    /* v4.17: click anywhere on stage advances dialogue; UI controls excluded */
    var stageEl = document.querySelector(".vk-stage");
    if (stageEl) {
      stageEl.addEventListener("click", function (ev) {
        if (!activeScene) return;
        if (ev.target && ev.target.closest("button, #vk-version-tag, #vk-story-box, .vk-modal, #vk-gm-modal")) return;
        advance();
      });
    }
    if (refs.skipBtn) {
      refs.skipBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        skip();
      });
    }
    window.addEventListener("keydown", function (ev) {
      if (!activeScene) return;
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        advance();
      } else if (ev.key === "Escape") {
        ev.preventDefault();
        skip();
      }
    });
  }

  function isActive() {
    return !!activeScene;
  }

  function getActiveInfo() {
    if (!activeScene) return null;
    return {
      sceneId: activeScene.id,
      lineIndex: lineIndex,
      totalLines: activeScene.lines.length,
      speaker: activeScene.lines[lineIndex].speaker,
      text: activeScene.lines[lineIndex].text
    };
  }

  function renderCurrentLine() {
    if (!activeScene || !refs.box) return;
    var line = activeScene.lines[lineIndex];
    var sp = VK.StoryData.getSpeaker(line.speaker);
    var pMeta = manifestRef && manifestRef.portraits ? manifestRef.portraits[sp.portraitKey] : null;
    var frame = refs.portrait ? refs.portrait.parentElement : null;
    if (frame) {
      var emb = frame.querySelector(".vk-story-emblem");
      if (!pMeta) {
        if (refs.portrait) refs.portrait.style.display = "none";
        if (!emb) {
          emb = document.createElement("div");
          emb.className = "vk-story-emblem";
          emb.style.cssText = "width:96px;height:96px;display:flex;align-items:center;justify-content:center;font-size:38px;color:#d9c3ff;background:radial-gradient(circle,#3b2b4a 0%,#1c1324 100%);";
          frame.appendChild(emb);
        }
        emb.textContent = sp.emblem || "\u2726";
        emb.style.display = "flex";
      } else {
        if (emb) emb.style.display = "none";
        if (refs.portrait) {
          refs.portrait.style.display = "block";
          refs.portrait.src = (window.VK_ASSET_DATA && window.VK_ASSET_DATA[pMeta.file]) || pMeta.file;
          refs.portrait.alt = sp.name;
        }
      }
    }
    if (refs.speaker) {
      refs.speaker.textContent = sp.name;
      refs.speaker.style.color = sp.color || "#faca5c";
    }
    if (refs.text) {
      refs.text.textContent = line.text;
    }
    if (refs.advanceHint) {
      var isLast = lineIndex >= activeScene.lines.length - 1;
      refs.advanceHint.textContent = isLast ? "CONTINUE \u25bc" : "NEXT \u25bc";
    }
    refs.box.classList.add("on");
    if (window.VK && VK.UI && VK.UI.playSfx) {
      var summonIdx = typeof activeScene.summonLineIndex === "number" ? activeScene.summonLineIndex : -1;
      if (lineIndex === summonIdx) VK.UI.playSfx("summon");
      else VK.UI.playSfx("dialogue_next");
    }
  }

  function startScene(sceneOrId, onComplete) {
    var scene = (typeof sceneOrId === "string") ? VK.StoryData.getScene(sceneOrId) : sceneOrId;
    if (!scene) {
      if (onComplete) onComplete();
      return false;
    }
    activeScene = scene;
    lineIndex = 0;
    onCompleteCb = onComplete || null;
    sceneElapsed = 0;
    summonElapsed = 0;
    particles = [];
    renderCurrentLine();
    return true;
  }

  function finishScene() {
    var cb = onCompleteCb;
    activeScene = null;
    lineIndex = 0;
    onCompleteCb = null;
    if (refs.box) refs.box.classList.remove("on");
    if (cb) cb();
  }

  function advance() {
    if (!activeScene) return false;
    if (lineIndex < activeScene.lines.length - 1) {
      lineIndex += 1;
      renderCurrentLine();
      return true;
    }
    finishScene();
    return false;
  }

  function skip() {
    if (!activeScene) return false;
    finishScene();
    return true;
  }

  function update(dt) {
    if (!activeScene) return;
    sceneElapsed += dt;
    if (activeScene.backdrop === "palace_summon" || activeScene.backdrop === "palace_revive") {
      var triggerIdx = typeof activeScene.summonLineIndex === "number" ? activeScene.summonLineIndex : 1;
      if (lineIndex >= triggerIdx) {
        summonElapsed += dt;
        // Spawn golden ascending light motes inside summoning pillar
        if (particles.length < 34 && Math.random() < dt * 26) {
          particles.push({
            x: 270 + (Math.random() - 0.5) * 98,
            y: 656 - Math.random() * 24,
            vy: 38 + Math.random() * 68,
            life: 0,
            maxLife: 1.0 + Math.random() * 1.1,
            size: 2 + Math.floor(Math.random() * 3)
          });
        }
      }
      for (var i = particles.length - 1; i >= 0; i--) {
        particles[i].life += dt;
        particles[i].y -= particles[i].vy * dt;
        if (particles[i].life >= particles[i].maxLife) particles.splice(i, 1);
      }
    }
  }

  function drawPalaceScene(ctx, w, h) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // 1. Warm-dark stone hall base gradient
    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#1d1324");
    grad.addColorStop(0.45, "#2b1b2b");
    grad.addColorStop(0.75, "#362229");
    grad.addColorStop(1, "#1a111a");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 2. Subtle brick wall masonry courses
    ctx.fillStyle = "rgba(18, 10, 18, 0.30)";
    for (var by = 40; by < 590; by += 26) {
      ctx.fillRect(0, by, w, 2);
      var off = ((by / 26) % 2) * 28;
      for (var bx = off; bx < w; bx += 56) {
        ctx.fillRect(bx, by, 2, 26);
      }
    }

    // 3. Arched stained-glass twilight windows (left, center, right)
    var winXs = [92, 270, 448];
    winXs.forEach(function (wx, idx) {
      var ww = idx === 1 ? 104 : 68;
      var wh = idx === 1 ? 236 : 196;
      var wy = idx === 1 ? 112 : 148;
      ctx.fillStyle = "#140c18";
      ctx.beginPath();
      ctx.arc(wx, wy + ww / 2, ww / 2 + 8, Math.PI, 0);
      ctx.lineTo(wx + ww / 2 + 8, wy + wh + 6);
      ctx.lineTo(wx - ww / 2 - 8, wy + wh + 6);
      ctx.closePath();
      ctx.fill();

      var wg = ctx.createLinearGradient(0, wy, 0, wy + wh);
      wg.addColorStop(0, "#2d3566");
      wg.addColorStop(0.55, "#594c7a");
      wg.addColorStop(1, "#c98b4e");
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(wx, wy + ww / 2, ww / 2, Math.PI, 0);
      ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.lineTo(wx - ww / 2, wy + wh);
      ctx.closePath();
      ctx.fill();

      // Mullions
      ctx.fillStyle = "#221622";
      ctx.fillRect(wx - 2, wy, 4, wh);
      ctx.fillRect(wx - ww / 2, wy + wh * 0.45, ww, 4);
      ctx.fillRect(wx - ww / 2, wy + wh * 0.72, ww, 4);

      // Soft angled light shaft
      ctx.fillStyle = "rgba(255, 224, 150, 0.055)";
      ctx.beginPath();
      ctx.moveTo(wx - ww / 2, wy + wh);
      ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.lineTo(wx + ww / 2 + 28, 700);
      ctx.lineTo(wx - ww / 2 - 28, 700);
      ctx.closePath();
      ctx.fill();
    });

    // 4. Ornate golden-trimmed stone pillars
    [22, 168, 372, 518].forEach(function (px) {
      var pw = 36;
      ctx.fillStyle = "#231926";
      ctx.fillRect(px - pw / 2, 0, pw, 600);
      ctx.fillStyle = "#48364a";
      ctx.fillRect(px - pw / 2 + 4, 0, pw - 10, 600);
      ctx.fillStyle = "#624b60";
      ctx.fillRect(px - pw / 2 + 8, 0, 8, 600);
      // Gold capital & base bands
      ctx.fillStyle = "#c9963e";
      ctx.fillRect(px - pw / 2 - 5, 58, pw + 10, 12);
      ctx.fillRect(px - pw / 2 - 5, 578, pw + 10, 14);
      ctx.fillStyle = "#f2cf78";
      ctx.fillRect(px - pw / 2 - 4, 60, pw + 8, 3);
      ctx.fillRect(px - pw / 2 - 4, 580, pw + 8, 3);
    });

    // 5. Palace marble floor
    var fg = ctx.createLinearGradient(0, 586, 0, h);
    fg.addColorStop(0, "#3a2835");
    fg.addColorStop(0.35, "#2d1f2a");
    fg.addColorStop(1, "#191019");
    ctx.fillStyle = fg;
    ctx.fillRect(0, 586, w, h - 586);

    // Checkered stone tiles perspective lines
    ctx.strokeStyle = "rgba(255, 224, 180, 0.08)";
    ctx.lineWidth = 2;
    for (var tx = -120; tx <= w + 120; tx += 60) {
      ctx.beginPath();
      ctx.moveTo(270 + (tx - 270) * 0.45, 586);
      ctx.lineTo(tx, h);
      ctx.stroke();
    }
    for (var ty = 610; ty < h; ty += 36) {
      ctx.beginPath();
      ctx.moveTo(0, ty);
      ctx.lineTo(w, ty);
      ctx.stroke();
    }

    // 6. Royal Throne dais & crimson throne chair (center back)
    ctx.fillStyle = "#4b2c31";
    ctx.fillRect(194, 536, 152, 54);
    ctx.fillStyle = "#7a3b3b";
    ctx.fillRect(202, 542, 136, 12);
    ctx.fillStyle = "#d9a952";
    ctx.fillRect(194, 536, 152, 4);
    ctx.fillRect(194, 560, 152, 3);
    // Throne backrest
    ctx.fillStyle = "#6b1f29";
    ctx.fillRect(228, 412, 84, 126);
    ctx.strokeStyle = "#d9a952";
    ctx.lineWidth = 4;
    ctx.strokeRect(228, 412, 84, 126);
    // Crown crest on throne
    ctx.fillStyle = "#faca5c";
    ctx.beginPath();
    ctx.moveTo(244, 412);
    ctx.lineTo(254, 386);
    ctx.lineTo(270, 404);
    ctx.lineTo(286, 386);
    ctx.lineTo(296, 412);
    ctx.closePath();
    ctx.fill();
    // Cushion
    ctx.fillStyle = "#9c2432";
    ctx.fillRect(236, 514, 68, 22);

    // 7. Royal Red Carpet runner
    ctx.fillStyle = "#781d29";
    ctx.beginPath();
    ctx.moveTo(212, 588);
    ctx.lineTo(328, 588);
    ctx.lineTo(398, h);
    ctx.lineTo(142, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#e0b354";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(216, 588);
    ctx.lineTo(150, h);
    ctx.moveTo(324, 588);
    ctx.lineTo(390, h);
    ctx.stroke();

    // 8. Flickering brass wall sconces (mounted on outer stone walls, clear of King & High Priest heads)
    [48, 492].forEach(function (fx, idx) {
      var fy = 408;
      var flick = Math.sin(sceneElapsed * 11 + idx * 2.1) * 3;
      // Brass wall bracket mounting plate
      ctx.fillStyle = "#3a291a";
      ctx.fillRect(fx - 8, fy + 2, 16, 28);
      ctx.fillStyle = "#c9963e";
      ctx.fillRect(fx - 14, fy - 4, 28, 9);
      ctx.fillRect(fx - 4, fy + 5, 8, 22);
      ctx.fillStyle = "#f2cf78";
      ctx.fillRect(fx - 12, fy - 3, 24, 3);
      var glow = ctx.createRadialGradient(fx, fy - 14, 4, fx, fy - 14, 58 + flick);
      glow.addColorStop(0, "rgba(255, 225, 130, 0.56)");
      glow.addColorStop(0.5, "rgba(255, 140, 48, 0.20)");
      glow.addColorStop(1, "rgba(255, 100, 20, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(fx, fy - 14, 58 + flick, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff9d2e";
      ctx.beginPath();
      ctx.arc(fx, fy - 14, 11 + flick * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff0a8";
      ctx.beginPath();
      ctx.arc(fx, fy - 12, 6, 0, Math.PI * 2);
      ctx.fill();
    });

    // 8b. Draw King & High Priest full-body sprites flanking the throne (if loaded in manifest)
    var curSpeaker = (activeScene && activeScene.lines[lineIndex]) ? activeScene.lines[lineIndex].speaker : null;
    function drawPalaceNpc(spriteKey, x, y, sc, isSpeaking) {
      var img = spritesRef[spriteKey];
      var meta = manifestRef && manifestRef.sprites ? manifestRef.sprites[spriteKey] : null;
      if (!img || !meta) return;
      var dw = Math.round(meta.width * sc);
      var dh = Math.round(meta.height * sc);
      var dx = Math.round(x - dw * (meta.anchor_x / meta.width));
      var dy = Math.round(y - dh * ((meta.anchor_y + 1) / meta.height));

      // Ground contact shadow
      ctx.save();
      ctx.fillStyle = "rgba(12, 8, 16, 0.48)";
      ctx.beginPath();
      ctx.ellipse(x, y + 2, dw * 0.30, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle active-speaker halo behind NPC
      if (isSpeaking) {
        var sg = ctx.createRadialGradient(x, y - dh * 0.5, 10, x, y - dh * 0.5, dh * 0.62);
        sg.addColorStop(0, "rgba(255, 232, 150, 0.34)");
        sg.addColorStop(0.6, "rgba(255, 210, 100, 0.12)");
        sg.addColorStop(1, "rgba(255, 210, 100, 0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(x, y - dh * 0.5, dh * 0.62, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = 0.88;
      }
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
    }

    // 9. Summoning / Revive 3-Beat Sequence (High Priest Cast -> Pillar Descends -> Soul Solidifies)
    var isRevive = activeScene && activeScene.backdrop === "palace_revive";
    var trig = activeScene && typeof activeScene.summonLineIndex === "number" ? activeScene.summonLineIndex : 1;
    var summoning = activeScene && lineIndex >= trig;
    var cx = 270, cy = 656;
    var priestX = 418, priestY = 622, priestSc = 2;

    // Beat timings (seconds after casting line begins):
    // Beat 1: 0.00 -> 0.55s  High Priest raises staff, tip glows, golden arc streams into circle
    // Beat 2: 0.40 -> 1.15s  Vertical holy light pillar descends from ceiling onto Knight
    // Beat 3: 0.85 -> 1.85s  Soul solidifies inside the descended light pillar
    var castActive = summoning && spritesRef["npc_high_priest_cast"];
    var castGlowProg = summoning ? Math.min(1, summonElapsed / 0.45) : 0;
    var beamProg = summoning ? Math.max(0, Math.min(1, (summonElapsed - 0.40) / 0.65)) : 0;
    var ringProg = isRevive ? (0.42 + castGlowProg * 0.58) : Math.min(1, summonElapsed / 0.85);
    var pulse = 0.85 + 0.15 * Math.sin(sceneElapsed * 7.5);

    drawPalaceNpc("npc_king_idle", 122, 622, 2, curSpeaker === "KING");
    drawPalaceNpc(castActive ? "npc_high_priest_cast" : "npc_high_priest_idle", priestX, priestY, priestSc, curSpeaker === "HIGH_PRIEST");

    // Beat 1 VFX: Radiant cross staff-tip glow + energy stream flowing down to magic circle
    if (castActive && castGlowProg > 0.02) {
      var pcMeta = manifestRef && manifestRef.sprites ? manifestRef.sprites["npc_high_priest_cast"] : null;
      var tipDx = (pcMeta && pcMeta.staff_tip ? pcMeta.staff_tip.dx_from_anchor : -41) * priestSc;
      var tipDy = (pcMeta && pcMeta.staff_tip ? pcMeta.staff_tip.dy_from_anchor : -76) * priestSc;
      var tipX = priestX + tipDx;
      var tipY = priestY + tipDy;
      var staffAlpha = Math.max(0.35, castGlowProg * (0.85 + 0.15 * Math.sin(sceneElapsed * 12)));

      ctx.save();
      var sg = ctx.createRadialGradient(tipX, tipY, 3, tipX, tipY, 46 * staffAlpha);
      sg.addColorStop(0, "rgba(255, 255, 232, " + (0.38 * staffAlpha).toFixed(3) + ")");
      sg.addColorStop(0.35, "rgba(255, 224, 120, " + (0.58 * staffAlpha).toFixed(3) + ")");
      sg.addColorStop(1, "rgba(255, 190, 60, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 46 * staffAlpha, 0, Math.PI * 2);
      ctx.fill();

      // Golden light arc from raised staff tip to center magic circle
      var arcEnd = Math.min(1, summonElapsed / 0.50);
      ctx.strokeStyle = "rgba(255, 240, 160, " + (0.72 * staffAlpha).toFixed(3) + ")";
      ctx.lineWidth = 3;
      ctx.beginPath();
      var ctrlX = (tipX + cx) * 0.5 - 12;
      var ctrlY = tipY - 26;
      var steps = 16;
      for (var s = 0; s <= steps; s++) {
        var t = (s / steps) * arcEnd;
        var qx = (1 - t) * (1 - t) * tipX + 2 * (1 - t) * t * ctrlX + t * t * cx;
        var qy = (1 - t) * (1 - t) * tipY + 2 * (1 - t) * t * ctrlY + t * t * (cy - 10);
        if (s === 0) ctx.moveTo(qx, qy); else ctx.lineTo(qx, qy);
      }
      ctx.stroke();

      // Traveling spark motes along the golden arc
      for (var m = 0; m < 4; m++) {
        var mt = (sceneElapsed * 1.9 + m * 0.25) % 1;
        if (mt <= arcEnd) {
          var mx = (1 - mt) * (1 - mt) * tipX + 2 * (1 - mt) * mt * ctrlX + mt * mt * cx;
          var my = (1 - mt) * (1 - mt) * tipY + 2 * (1 - mt) * mt * ctrlY + mt * mt * (cy - 10);
          ctx.fillStyle = "rgba(255, 252, 210, 0.92)";
          ctx.fillRect(Math.round(mx) - 2, Math.round(my) - 2, 4, 4);
        }
      }
      ctx.restore();
    }

    if (isRevive || summoning) {
      var rad = 24 + ringProg * 68;

      var pool = ctx.createRadialGradient(cx, cy, 8, cx, cy, rad * 1.35);
      pool.addColorStop(0, "rgba(255, 240, 165, " + (0.62 * ringProg).toFixed(3) + ")");
      pool.addColorStop(0.55, "rgba(250, 200, 82, " + (0.30 * ringProg).toFixed(3) + ")");
      pool.addColorStop(1, "rgba(250, 200, 82, 0)");
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rad * 1.35, rad * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 232, 138, " + (0.95 * ringProg * pulse).toFixed(3) + ")";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rad, rad * 0.30, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 250, 210, " + (0.80 * ringProg).toFixed(3) + ")";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rad * 0.72, rad * 0.21, 0, 0, Math.PI * 2);
      ctx.stroke();

      for (var k = 0; k < 8; k++) {
        var ang = sceneElapsed * (summoning ? 1.5 : 0.55) + (Math.PI * 2 * k) / 8;
        var rx = cx + Math.cos(ang) * rad * 0.86;
        var ry = cy + Math.sin(ang) * rad * 0.255;
        ctx.fillStyle = "rgba(255, 244, 190, " + (0.92 * ringProg).toFixed(3) + ")";
        ctx.fillRect(Math.round(rx) - 2, Math.round(ry) - 2, 4, 4);
      }

      // Beat 2 VFX: Vertical holy light pillar descends smoothly from top to circle
      if (summoning && beamProg > 0.01) {
        var beamW = 68 + beamProg * 36;
        var beamH = (cy + 12) * Math.min(1, beamProg * 1.25);
        var beamG = ctx.createLinearGradient(cx - beamW / 2, 0, cx + beamW / 2, 0);
        beamG.addColorStop(0, "rgba(255, 236, 150, 0)");
        beamG.addColorStop(0.28, "rgba(255, 236, 150, " + (0.26 * beamProg * pulse).toFixed(3) + ")");
        beamG.addColorStop(0.5, "rgba(255, 252, 224, " + (0.54 * beamProg * pulse).toFixed(3) + ")");
        beamG.addColorStop(0.72, "rgba(255, 236, 150, " + (0.26 * beamProg * pulse).toFixed(3) + ")");
        beamG.addColorStop(1, "rgba(255, 236, 150, 0)");
        ctx.fillStyle = beamG;
        ctx.fillRect(cx - beamW / 2, 0, beamW, beamH);
      }

      var kImg = spritesRef["hero_knight_idle"];
      var kMeta = manifestRef && manifestRef.sprites ? manifestRef.sprites["hero_knight_idle"] : null;
      if (kImg && kMeta) {
        var sc = 2;
        var dw = Math.round(kMeta.width * sc);
        var dh = Math.round(kMeta.height * sc);
        var dx = Math.round(cx - dw * (kMeta.anchor_x / kMeta.width));
        var dy = Math.round(cy - dh * ((kMeta.anchor_y + 1) / kMeta.height));

        if (isRevive) {
          // Beat 3: Standing translucent ghostly soul solidifies ONLY after pillar descends!
          var solidProg = summoning ? Math.max(0, Math.min(1, (summonElapsed - 0.85) / 1.0)) : 0;
          var easeSolid = 1 - Math.pow(1 - solidProg, 2);
          var floatY = Math.sin(sceneElapsed * 3.0) * (3.5 * (1 - easeSolid));

          // Soft pale cyan-white spirit aura behind soul
          var soulAlpha = 1 - easeSolid;
          if (soulAlpha > 0.02) {
            var aura = ctx.createRadialGradient(cx, dy + dh * 0.5 + floatY, 10, cx, dy + dh * 0.5 + floatY, dh * 0.66);
            aura.addColorStop(0, "rgba(210, 245, 255, " + (0.48 * soulAlpha).toFixed(3) + ")");
            aura.addColorStop(0.55, "rgba(175, 230, 255, " + (0.20 * soulAlpha).toFixed(3) + ")");
            aura.addColorStop(1, "rgba(175, 230, 255, 0)");
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(cx, dy + dh * 0.5 + floatY, dh * 0.66, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.save();
          if (solidProg < 1) {
            // Desaturated bright spirit look smoothly shifting to normal full-color solid Knight
            var br = (1.55 - 0.55 * easeSolid).toFixed(2);
            var sat = (0.35 + 0.65 * easeSolid).toFixed(2);
            ctx.filter = "brightness(" + br + ") saturate(" + sat + ")";
          }
          ctx.globalAlpha = 0.48 + 0.52 * easeSolid;
          ctx.drawImage(kImg, dx, Math.round(dy + floatY), dw, dh);
          ctx.filter = "none";
          ctx.restore();
        } else if (summoning) {
          var kAlpha = Math.max(0, Math.min(1, (summonElapsed - 0.80) / 0.85));
          if (kAlpha > 0.01) {
            ctx.save();
            ctx.globalAlpha = kAlpha;
            ctx.drawImage(kImg, dx, Math.round(dy - Math.sin(sceneElapsed * 2.6) * 2), dw, dh);
            ctx.restore();
          }
        }
      }

      if (summoning) {
        particles.forEach(function (pt) {
          var a = (1 - pt.life / pt.maxLife) * 0.92;
          ctx.fillStyle = "rgba(255, 244, 175, " + a.toFixed(3) + ")";
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
        });
      }
    }

    // Small tasteful label banner near top of palace hall
    ctx.fillStyle = "rgba(20, 14, 24, 0.72)";
    ctx.fillRect(156, 26, 228, 32);
    ctx.strokeStyle = "rgba(217, 169, 82, 0.7)";
    ctx.lineWidth = 2;
    ctx.strokeRect(156, 26, 228, 32);
    ctx.font = "900 13px Georgia, serif";
    ctx.fillStyle = "#faca5c";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ROYAL PALACE HALL", 270, 42);

    ctx.restore();
  }

  function setSummonElapsed(val) {
    summonElapsed = Math.max(0, val || 0);
  }

  return {
    init: init,
    isActive: isActive,
    getActiveInfo: getActiveInfo,
    startScene: startScene,
    advance: advance,
    skip: skip,
    update: update,
    setSummonElapsed: setSummonElapsed,
    drawPalaceScene: drawPalaceScene
  };
})();
