/*
 * Mil-Extension — Discord Rich Presence (Pure Node.js IPC over Windows Named Pipe)
 * Zero external npm dependencies. Connects to \\.\pipe\discord-ipc-0..9.
 */
(function (global) {
  "use strict";

  var STORE_KEY = "milExt.discordRpc";
  var OP_HANDSHAKE = 0;
  var OP_FRAME = 1;
  var OP_CLOSE = 2;
  var OP_PING = 3;
  var OP_PONG = 4;

  var netMod = null;
  var procMod = null;
  try {
    if (typeof global.require === "function") {
      netMod = global.require("net");
      procMod = global.require("process");
    } else if (typeof global.cep_node !== "undefined" && typeof global.cep_node.require === "function") {
      netMod = global.cep_node.require("net");
      procMod = global.cep_node.require("process");
    }
  } catch (e) {
    netMod = null;
  }

  var socket = null;
  var connected = false;
  var ready = false;
  var pipeIdx = 0;
  var sessionStart = Math.floor(Date.now() / 1000);
  var lastStatusData = null;
  var lastSignature = "";
  var reconnectTimer = null;
  var pollTimer = null;
  var rxBuf = null;
  var statusLabelEl = null;

  var defaults = {
    enabled: false,
    clientId: "",
    largeImage: "",
    largeText: "Adobe After Effects",
    smallImage: "",
    smallText: "",
    hideProjectName: false,
    showLayerCount: true
  };

  var cfg = loadConfig();

  function loadConfig() {
    try {
      var raw = global.localStorage.getItem(STORE_KEY);
      if (!raw) { return cloneObj(defaults); }
      var parsed = JSON.parse(raw);
      var out = cloneObj(defaults);
      for (var k in out) {
        if (Object.prototype.hasOwnProperty.call(out, k) && parsed[k] !== undefined) {
          out[k] = parsed[k];
        }
      }
      return out;
    } catch (err) {
      return cloneObj(defaults);
    }
  }

  function cloneObj(o) {
    var out = {};
    for (var k in o) {
      if (Object.prototype.hasOwnProperty.call(o, k)) { out[k] = o[k]; }
    }
    return out;
  }

  function saveConfig() {
    try {
      global.localStorage.setItem(STORE_KEY, JSON.stringify(cfg));
    } catch (err) {}
  }

  function setRpcStatus(text, isError) {
    if (!statusLabelEl) { return; }
    statusLabelEl.textContent = text;
    statusLabelEl.classList.toggle("note--error", !!isError);
    statusLabelEl.classList.toggle("is-connected", !isError && text === "Connected");
  }

  function encodePacket(op, obj) {
    var payload = Buffer.from(JSON.stringify(obj), "utf8");
    var header = Buffer.alloc(8);
    header.writeInt32LE(op, 0);
    header.writeInt32LE(payload.length, 4);
    return Buffer.concat([header, payload]);
  }

  function getPipePath(idx) {
    if (procMod && procMod.platform === "win32") {
      return "\\\\?\\pipe\\discord-ipc-" + idx;
    }
    return "\\\\?\\pipe\\discord-ipc-" + idx;
  }

  function clearTimers() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  }

  function disconnect(silent) {
    ready = false;
    connected = false;
    lastSignature = "";
    if (socket) {
      try {
        if (!socket.destroyed) {
          socket.end(encodePacket(OP_CLOSE, {}));
          socket.destroy();
        }
      } catch (e) {}
      socket = null;
    }
    if (!silent) {
      setRpcStatus(cfg.enabled ? "Disconnected" : "Off", false);
    }
  }

  function scheduleReconnect() {
    if (!cfg.enabled || reconnectTimer) { return; }
    reconnectTimer = setTimeout(function () {
      reconnectTimer = null;
      if (cfg.enabled && !connected) {
        pipeIdx = 0;
        tryConnect();
      }
    }, 10000);
  }

  function handleIncoming(chunk) {
    rxBuf = rxBuf ? Buffer.concat([rxBuf, chunk]) : chunk;
    while (rxBuf.length >= 8) {
      var op = rxBuf.readInt32LE(0);
      var len = rxBuf.readInt32LE(4);
      if (rxBuf.length < 8 + len) { break; }
      var body = rxBuf.slice(8, 8 + len).toString("utf8");
      rxBuf = rxBuf.slice(8 + len);

      if (op === OP_PING) {
        try { socket.write(encodePacket(OP_PONG, JSON.parse(body || "{}"))); } catch (e) {}
      } else if (op === OP_FRAME) {
        try {
          var msg = JSON.parse(body);
          if (msg && msg.evt === "READY") {
            ready = true;
            setRpcStatus("Connected", false);
            sendActivity(true);
          } else if (msg && msg.evt === "ERROR") {
            setRpcStatus("Discord error: " + (msg.data && msg.data.message ? msg.data.message : "unknown"), true);
          }
        } catch (eParse) {}
      }
    }
  }

  function tryConnect() {
    if (!cfg.enabled) { return; }
    if (!netMod) {
      setRpcStatus("Restart After Effects once to enable Node IPC.", true);
      return;
    }
    var cid = String(cfg.clientId || "").replace(/\s+/g, "");
    if (!cid || !/^\d{15,22}$/.test(cid)) {
      setRpcStatus("Enter a valid Discord Application ID (digits).", true);
      return;
    }
    if (pipeIdx > 9) {
      setRpcStatus("Discord Desktop not found. Retrying...", true);
      scheduleReconnect();
      return;
    }

    setRpcStatus("Connecting to Discord...", false);
    rxBuf = null;
    var s = netMod.createConnection(getPipePath(pipeIdx));
    socket = s;

    var opened = false;
    s.on("connect", function () {
      opened = true;
      connected = true;
      ready = false;
      try {
        s.write(encodePacket(OP_HANDSHAKE, { v: 1, client_id: cid }));
      } catch (eWrite) {
        disconnect(true);
        setRpcStatus("Handshake failed.", true);
      }
    });

    s.on("data", handleIncoming);

    s.on("error", function () {
      if (!opened) {
        pipeIdx++;
        try { s.destroy(); } catch (e) {}
        socket = null;
        tryConnect();
      }
    });

    s.on("close", function () {
      if (opened) {
        connected = false;
        ready = false;
        socket = null;
        if (cfg.enabled) {
          setRpcStatus("Discord closed. Retrying...", false);
          scheduleReconnect();
        }
      }
    });
  }

  function buildActivityPayload(status) {
    var details = cfg.hideProjectName
      ? "Editing a project"
      : ((status && status.projectName) ? status.projectName : "Untitled Project.aep");
    var state = "Idle";
    if (status && status.hasComp && status.comp) {
      state = status.comp.name + (cfg.showLayerCount ? (" (" + status.comp.numLayers + ")") : "");
    }
    // Discord enforces 2..128 chars for details/state.
    if (details.length < 2) { details += " "; }
    if (state.length < 2) { state += " "; }
    details = details.slice(0, 128);
    state = state.slice(0, 128);

    var activity = {
      details: details,
      state: state,
      timestamps: { start: sessionStart },
      instance: false
    };

    var assets = {};
    var largeImg = String(cfg.largeImage || "").trim();
    var largeTxt = String(cfg.largeText || "").trim();
    var smallImg = String(cfg.smallImage || "").trim();
    var smallTxt = String(cfg.smallText || "").trim();
    if (largeImg) { assets.large_image = largeImg; }
    if (largeTxt && largeImg) { assets.large_text = largeTxt.slice(0, 128); }
    if (smallImg) { assets.small_image = smallImg; }
    if (smallTxt && smallImg) { assets.small_text = smallTxt.slice(0, 128); }
    if (assets.large_image || assets.small_image) {
      activity.assets = assets;
    }
    return activity;
  }

  function sendActivity(force) {
    if (!cfg.enabled || !connected || !ready || !socket || socket.destroyed) { return; }
    var act = buildActivityPayload(lastStatusData);
    var sig = JSON.stringify(act);
    if (!force && sig === lastSignature) { return; }
    lastSignature = sig;

    var pid = (procMod && procMod.pid) ? procMod.pid : 1;
    var packet = encodePacket(OP_FRAME, {
      cmd: "SET_ACTIVITY",
      args: { pid: pid, activity: act },
      nonce: String(Date.now()) + "-" + Math.random().toString(16).slice(2)
    });
    try {
      socket.write(packet);
    } catch (e) {
      disconnect(true);
      scheduleReconnect();
    }
  }

  function startPolling() {
    if (pollTimer) { return; }
    pollTimer = setInterval(function () {
      if (!cfg.enabled) { return; }
      if (typeof global.MilAppRefresh === "function") {
        global.MilAppRefresh(true);
      }
    }, 2500);
  }

  function applyEnabledState() {
    clearTimers();
    if (cfg.enabled) {
      pipeIdx = 0;
      startPolling();
      tryConnect();
    } else {
      disconnect(false);
    }
  }

  function onStatusUpdate(statusData) {
    lastStatusData = statusData;
    if (cfg.enabled && ready) {
      sendActivity(false);
    }
  }

  function init(container) {
    if (!container) { return; }
    container.innerHTML = [
      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Discord RPC</h2>',
      '    <span id="rpc-status" class="card-meta">Off</span>',
      '  </div>',
      '  <label class="check-row"><input id="rpc-enabled" type="checkbox"><span>Show editing activity on Discord</span></label>',
      '  <div class="field">',
      '    <label class="field-label" for="rpc-client-id">Discord Application ID</label>',
      '    <input id="rpc-client-id" class="input" type="text" placeholder="e.g. 1234567890123456789">',
      '  </div>',
      '  <div class="field-grid">',
      '    <div class="field">',
      '      <label class="field-label" for="rpc-large-img">Large Image (URL / key)</label>',
      '      <input id="rpc-large-img" class="input" type="text" placeholder="Optional https:// or key">',
      '    </div>',
      '    <div class="field">',
      '      <label class="field-label" for="rpc-small-img">Small Image (URL / key)</label>',
      '      <input id="rpc-small-img" class="input" type="text" placeholder="Optional">',
      '    </div>',
      '  </div>',
      '  <div class="field-grid">',
      '    <div class="field">',
      '      <label class="field-label" for="rpc-large-text">Large Hover Text</label>',
      '      <input id="rpc-large-text" class="input" type="text" placeholder="Adobe After Effects">',
      '    </div>',
      '    <div class="field">',
      '      <label class="field-label" for="rpc-small-text">Small Hover Text</label>',
      '      <input id="rpc-small-text" class="input" type="text" placeholder="Optional">',
      '    </div>',
      '  </div>',
      '  <label class="check-row"><input id="rpc-hide-proj" type="checkbox"><span>Hide project filename (.aep)</span></label>',
      '  <label class="check-row"><input id="rpc-show-layers" type="checkbox"><span>Show layer count next to comp name</span></label>',
      '  <div class="btn-row">',
      '    <button id="btn-rpc-update" class="btn btn--secondary btn--sm" type="button">Update Now</button>',
      '  </div>',
      '  <p class="note">Create an app named &quot;After Effects&quot; at discord.com/developers/applications and paste its Application ID above.</p>',
      '</article>'
    ].join("\n");

    var el = global.MilUI.el;
    statusLabelEl = el("rpc-status");

    el("rpc-enabled").checked = !!cfg.enabled;
    el("rpc-client-id").value = cfg.clientId || "";
    el("rpc-large-img").value = cfg.largeImage || "";
    el("rpc-small-img").value = cfg.smallImage || "";
    el("rpc-large-text").value = cfg.largeText || "Adobe After Effects";
    el("rpc-small-text").value = cfg.smallText || "";
    el("rpc-hide-proj").checked = !!cfg.hideProjectName;
    el("rpc-show-layers").checked = cfg.showLayerCount !== false;

    function syncCfgFromUI() {
      cfg.enabled = el("rpc-enabled").checked;
      cfg.clientId = el("rpc-client-id").value.trim();
      cfg.largeImage = el("rpc-large-img").value.trim();
      cfg.smallImage = el("rpc-small-img").value.trim();
      cfg.largeText = el("rpc-large-text").value.trim() || "Adobe After Effects";
      cfg.smallText = el("rpc-small-text").value.trim();
      cfg.hideProjectName = el("rpc-hide-proj").checked;
      cfg.showLayerCount = el("rpc-show-layers").checked;
      saveConfig();
    }

    el("rpc-enabled").addEventListener("change", function () {
      syncCfgFromUI();
      applyEnabledState();
    });
    ["rpc-client-id", "rpc-large-img", "rpc-small-img", "rpc-large-text", "rpc-small-text", "rpc-hide-proj", "rpc-show-layers"].forEach(function (id) {
      el(id).addEventListener("change", function () {
        syncCfgFromUI();
        if (cfg.enabled) {
          if (id === "rpc-client-id") {
            disconnect(true);
            applyEnabledState();
          } else {
            sendActivity(true);
          }
        }
      });
    });

    el("btn-rpc-update").addEventListener("click", function () {
      syncCfgFromUI();
      if (!cfg.enabled) {
        setRpcStatus("Enable the toggle first.", false);
        return;
      }
      if (!connected || !ready) {
        applyEnabledState();
      } else if (typeof global.MilAppRefresh === "function") {
        global.MilAppRefresh(true).then(function () {
          sendActivity(true);
          setRpcStatus("Updated.", false);
        });
      } else {
        sendActivity(true);
        setRpcStatus("Updated.", false);
      }
    });

    window.addEventListener("beforeunload", function () {
      clearTimers();
      disconnect(true);
    });

    if (cfg.enabled) {
      applyEnabledState();
    } else if (!netMod) {
      setRpcStatus("Restart AE once to enable Node IPC.", false);
    }
  }

  global.MilDiscord = {
    init: init,
    onStatusUpdate: onStatusUpdate,
    _encodePacket: encodePacket
  };
}(window));
