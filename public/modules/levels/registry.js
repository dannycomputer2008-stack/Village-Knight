/* VK.Levels - Level registry so adding a new zone only requires registering a data file */
window.VK = window.VK || {};

VK.Levels = (function () {
  "use strict";

  var registry = {};
  var order = [];
  var defaultId = null;

  function register(id, def) {
    if (!id || !def) throw new Error("VK.Levels.register requires id and definition");
    if (!registry[id]) order.push(id);
    def.id = id;
    registry[id] = def;
    if (!defaultId) defaultId = id;
    return def;
  }

  function get(id) {
    var key = id || defaultId;
    if (!registry[key]) {
      throw new Error("Level not registered: " + key);
    }
    return registry[key];
  }

  function list() {
    return order.map(function (id) { return registry[id]; });
  }

  return {
    register: register,
    get: get,
    list: list,
    get defaultId() { return defaultId; }
  };
})();
