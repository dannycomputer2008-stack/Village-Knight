/* VK.GM - Standalone GM Debug Menu (v4.17)
 * Flip VK.GM_ENABLED = false for production release to completely disable entry.
 */
window.VK = window.VK || {};
VK.GM_ENABLED = true;

VK.GM = (function () {
  "use strict";

  var hooks = null;
  var panelEl = null;
  var tapCount = 0;
  var lastTapMs = 0;
  var flags = {
    infiniteReroll: false,
    godMode: false
  };

  function isInfiniteReroll() {
    return !!VK.GM_ENABLED && !!flags.infiniteReroll;
  }

  function isGodMode() {
    return !!VK.GM_ENABLED && !!flags.godMode;
  }

  function buildPanel() {
    if (panelEl || !document.body) return panelEl;
    var wrap = document.createElement("div");
    wrap.id = "vk-gm-modal";
    wrap.style.cssText =
      "display:none;position:fixed;inset:0;z-index:9999;background:rgba(12,8,16,0.72);" +
      "align-items:center;justify-content:center;padding:16px;";

    var card = document.createElement("div");
    card.style.cssText =
      "width:min(340px,92vw);background:linear-gradient(180deg,#241b2c,#17111d);" +
      "border:2px solid #d4af5f;border-radius:12px;padding:16px;color:#f7ecd2;" +
      "font-family:inherit;box-shadow:0 12px 40px rgba(0,0,0,0.65);";

    var header = document.createElement("div");
    header.style.cssText = "display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;";
    header.innerHTML =
      '<div style="font-size:14px;font-weight:900;letter-spacing:0.12em;color:#ffd97a;">⚙ GM DEBUG MENU</div>' +
      '<button type="button" id="vk-gm-close" style="background:#33263d;border:1px solid #8a7350;color:#ffd97a;border-radius:6px;padding:4px 10px;font-weight:800;cursor:pointer;">✕</button>';
    card.appendChild(header);

    // 1. Dynamic level jump list from VK.Levels
    var jumpLabel = document.createElement("div");
    jumpLabel.style.cssText = "font-size:11px;font-weight:800;letter-spacing:0.1em;color:#c9b896;margin:6px 0;";
    jumpLabel.textContent = "JUMP TO MAP (AUTO PARTY)";
    card.appendChild(jumpLabel);

    var jumpRow = document.createElement("div");
    jumpRow.id = "vk-gm-levels";
    jumpRow.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;";
    var levels = (VK.Levels && VK.Levels.list) ? VK.Levels.list() : [];
    levels.forEach(function (lv) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("data-gm-level", lv.id);
      b.textContent = (lv.id === "village" ? "Village" : (lv.id === "forest" ? "Forest" : lv.id));
      b.style.cssText =
        "flex:1;min-width:92px;padding:8px 10px;border-radius:8px;border:1.5px solid #9d824d;" +
        "background:#2f2438;color:#fff2cc;font-weight:800;font-size:12px;cursor:pointer;";
      b.addEventListener("click", function () {
        if (hooks && hooks.jumpLevel) hooks.jumpLevel(lv.id);
        close();
      });
      jumpRow.appendChild(b);
    });
    card.appendChild(jumpRow);

    function makeToggle(id, title, getVal, onToggle) {
      var b = document.createElement("button");
      b.type = "button";
      b.id = id;
      b.style.cssText =
        "width:100%;display:flex;align-items:center;justify-content:space-between;" +
        "padding:10px 12px;margin-bottom:8px;border-radius:8px;border:1.5px solid #6e5a3e;" +
        "background:#2a2033;color:#f7ecd2;font-weight:800;font-size:12px;cursor:pointer;";
      var sync = function () {
        var on = getVal();
        b.innerHTML =
          '<span>' + title + '</span>' +
          '<span style="padding:2px 8px;border-radius:999px;font-size:11px;font-weight:900;' +
          (on ? 'background:#2e8b57;color:#eafff0;border:1px solid #67e097;' : 'background:#3e3347;color:#b8adc4;border:1px solid #685c75;') +
          '">' + (on ? 'ON' : 'OFF') + '</span>';
      };
      b.addEventListener("click", function () { onToggle(); sync(); });
      b._sync = sync;
      sync();
      return b;
    }

    function makeAction(id, label, color, onClick) {
      var b = document.createElement("button");
      b.type = "button";
      b.id = id;
      b.textContent = label;
      b.style.cssText =
        "width:100%;padding:10px 12px;margin-bottom:8px;border-radius:8px;" +
        "border:1.5px solid " + color + ";background:#2d2236;color:" + color + ";" +
        "font-weight:900;font-size:12px;letter-spacing:0.06em;cursor:pointer;";
      b.addEventListener("click", function () { onClick(); });
      return b;
    }

    // 2. Infinite Reroll toggle
    card.appendChild(makeToggle("vk-gm-inf-reroll", "INFINITE REROLL", function () {
      return flags.infiniteReroll;
    }, function () {
      flags.infiniteReroll = !flags.infiniteReroll;
      if (hooks && hooks.onFlagChange) hooks.onFlagChange(flags);
    }));

    // 3. God Mode toggle
    card.appendChild(makeToggle("vk-gm-god", "GOD MODE (NO DMG)", function () {
      return flags.godMode;
    }, function () {
      flags.godMode = !flags.godMode;
      if (hooks && hooks.onFlagChange) hooks.onFlagChange(flags);
    }));

    // 4. Instant Level Up button
    card.appendChild(makeAction("vk-gm-levelup", "▲ LEVEL UP (+10)", "#ffd97a", function () {
      if (hooks && hooks.levelUp) hooks.levelUp();
      close();
    }));

    // 5. Kill All Enemies button
    card.appendChild(makeAction("vk-gm-killall", "☠ KILL ALL ENEMIES", "#ff7b7b", function () {
      if (hooks && hooks.killAll) hooks.killAll();
      close();
    }));

    wrap.appendChild(card);
    wrap.addEventListener("click", function (ev) {
      if (ev.target === wrap) close();
    });
    document.body.appendChild(wrap);
    var closeBtn = wrap.querySelector("#vk-gm-close");
    if (closeBtn) closeBtn.addEventListener("click", close);
    panelEl = wrap;
    return wrap;
  }

  function open() {
    if (!VK.GM_ENABLED) return false;
    var el = buildPanel();
    if (!el) return false;
    el.style.display = "flex";
    var ir = el.querySelector("#vk-gm-inf-reroll"); if (ir && ir._sync) ir._sync();
    var gm = el.querySelector("#vk-gm-god"); if (gm && gm._sync) gm._sync();
    return true;
  }

  function close() {
    if (panelEl) panelEl.style.display = "none";
  }

  function init(gmHooks) {
    hooks = gmHooks || {};
    if (!VK.GM_ENABLED) return;
    var verEl = document.getElementById("vk-version-tag");
    if (!verEl) return;
    verEl.style.cursor = "pointer";
    verEl.title = "v4.17";
    verEl.addEventListener("click", function () {
      var now = Date.now();
      if (now - lastTapMs > 1800) tapCount = 0;
      lastTapMs = now;
      tapCount += 1;
      if (tapCount >= 5) {
        tapCount = 0;
        open();
      }
    });
  }

  return {
    init: init,
    open: open,
    close: close,
    isInfiniteReroll: isInfiniteReroll,
    isGodMode: isGodMode,
    getFlags: function () { return { infiniteReroll: flags.infiniteReroll, godMode: flags.godMode }; },
    setFlag: function (k, v) {
      if (k in flags) flags[k] = !!v;
      if (hooks && hooks.onFlagChange) hooks.onFlagChange(flags);
    }
  };
})();
