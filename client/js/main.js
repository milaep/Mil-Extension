/*
 * Mil-Extension — Client Bootstrap
 */
(function (global) {
  "use strict";

  function renderScoreboard(status) {
    var layersEl = global.MilUI.el("score-layers");
    var resEl = global.MilUI.el("score-res");
    var timingEl = global.MilUI.el("score-timing");
    var compNameEl = global.MilUI.el("score-comp-name");
    if (!layersEl || !resEl || !timingEl || !compNameEl) { return; }

    if (!status || !status.hasComp || !status.comp) {
      layersEl.textContent = "-- / --";
      resEl.textContent = "No Comp";
      resEl.classList.remove("is-active-comp");
      timingEl.textContent = "-- fps";
      compNameEl.textContent = status && status.hostVersion
        ? "AE " + status.hostVersion + " · Open a composition"
        : "Open a composition to read status";
      compNameEl.title = compNameEl.textContent;
      return;
    }

    var c = status.comp;
    layersEl.textContent = c.selectedLayers + " / " + c.numLayers + " layers" + (c.selectedKeys > 0 ? " · " + c.selectedKeys + "k" : "");
    resEl.textContent = c.width + "\u00d7" + c.height;
    resEl.classList.add("is-active-comp");
    timingEl.textContent = c.frameRate + "fps · " + c.durationLabel;
    compNameEl.textContent = c.name + " · CTI " + c.timeLabel;
    compNameEl.title = compNameEl.textContent;
  }

  function refreshStatus(silent) {
    if (!global.MilBridge.hasCEP) {
      global.MilUI.showStatus("Open inside After Effects (Window > Extensions > Mil-Extension).", "error");
      return Promise.resolve(null);
    }
    return global.MilBridge.invoke("core.getStatus", {})
      .then(function (res) {
        global.MilState.setStatus(res.data);
        renderScoreboard(res.data);
        if (res.data && res.data.loadErrors && res.data.loadErrors.length) {
          for (var i = 0; i < res.data.loadErrors.length; i++) {
            global.MilState.addLog("error", res.data.loadErrors[i]);
          }
          global.MilUI.showStatus("Host load error — open Log for details.", "error");
        } else if (!silent) {
          global.MilUI.showStatus("Status refreshed.", "muted");
        }
        if (typeof global.MilUI.onStatusUpdate === "function") {
          global.MilUI.onStatusUpdate(res.data);
        }
        if (global.MilDiscord && typeof global.MilDiscord.onStatusUpdate === "function") {
          global.MilDiscord.onStatusUpdate(res.data);
        }
        return res.data;
      })
      .catch(function (err) {
        var msg = (err && err.message) ? err.message : "Failed to read AE status.";
        var detail = (err && err.details) ? (" — " + err.details) : "";
        global.MilUI.showStatus(msg, "error");
        global.MilState.addLog("error", msg + detail);
        return null;
      });
  }

  global.MilAppRefresh = refreshStatus;

  function wireFooter() {
    var bar = global.MilUI.el("status-bar");
    var drawer = global.MilUI.el("log-drawer");
    var toggle = global.MilUI.el("status-toggle");

    function toggleDrawer() {
      var open = drawer.classList.toggle("is-open");
      bar.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.textContent = open ? "Hide" : "Log";
    }

    bar.addEventListener("click", toggleDrawer);
    bar.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        toggleDrawer();
      }
    });
  }

  function initModules() {
    var order = ["fav", "graph", "layer", "align", "project", "fxtools", "more"];
    for (var i = 0; i < order.length; i++) {
      var key = order[i];
      var panel = global.MilUI.el("panel-" + key);
      var mod = global.MilUI.modules[key];
      if (panel && mod && typeof mod.init === "function") {
        mod.init(panel);
      } else if (panel) {
        panel.innerHTML = '<div class="empty-state">Module "' + key.toUpperCase() + '" is not loaded yet.</div>';
      }
    }
  }

  function wireGlobalSearch() {
    var input = global.MilUI.el("global-search-input");
    var clearBtn = global.MilUI.el("global-search-clear");
    var resultsEl = global.MilUI.el("global-search-results");
    if (!input || !resultsEl) { return; }

    function runSearch() {
      var q = String(input.value || "").replace(/^\s+|\s+$/g, "").toLowerCase();
      if (clearBtn) { clearBtn.classList.toggle("is-hidden", !q); }
      if (!q) {
        resultsEl.classList.add("is-hidden");
        resultsEl.innerHTML = "";
        return;
      }

      var matches = [];
      var buttons = document.querySelectorAll(".panel-main button[data-action-btn='true']");
      for (var i = 0; i < buttons.length; i++) {
        var btn = buttons[i];
        var label = (btn.textContent || btn.getAttribute("title") || "").replace(/\s+/g, " ").trim();
        var titleAttr = (btn.getAttribute("title") || "").replace(/\s+/g, " ").trim();
        var sec = btn.closest ? btn.closest(".tab-panel") : null;
        var panelKey = sec ? sec.getAttribute("data-panel") : "";
        if (panelKey === "fav") { continue; }
        var tabLabels = { graph: "Graph", layer: "Layer", align: "Align", project: "Proj", fxtools: "FX", more: "More" };
        var tabName = tabLabels[panelKey] || panelKey;
        var haystack = (label + " " + titleAttr + " " + tabName).toLowerCase();
        if (label && haystack.indexOf(q) !== -1) {
          matches.push({ btn: btn, label: titleAttr && label.length < 2 ? titleAttr : label, tab: tabName });
        }
      }

      resultsEl.innerHTML = "";
      if (!matches.length) {
        var empty = document.createElement("div");
        empty.className = "note";
        empty.textContent = "No matching tools found.";
        resultsEl.appendChild(empty);
      } else {
        var cap = Math.min(matches.length, 24);
        for (var j = 0; j < cap; j++) {
          (function (m) {
            var item = document.createElement("button");
            item.type = "button";
            item.className = "search-hit";
            var nameSpan = document.createElement("span");
            nameSpan.className = "search-hit-label";
            nameSpan.textContent = m.label;
            var tagSpan = document.createElement("span");
            tagSpan.className = "search-hit-tag";
            tagSpan.textContent = m.tab;
            item.appendChild(nameSpan);
            item.appendChild(tagSpan);
            item.addEventListener("click", function () {
              m.btn.click();
            });
            resultsEl.appendChild(item);
          }(matches[j]));
        }
      }
      resultsEl.classList.remove("is-hidden");
    }

    input.addEventListener("input", runSearch);
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        input.value = "";
        runSearch();
      }
    });
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        input.value = "";
        runSearch();
        input.focus();
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    global.MilUI.wireConfirmModal();
    wireFooter();
    global.MilNav.init();
    initModules();
    wireGlobalSearch();

    // Release mouse-click focus on buttons so CEP doesn't leave sticky focus outlines
    // or hijack After Effects keyboard shortcuts (keyboard Tab/Enter focus stays intact).
    document.addEventListener("click", function (ev) {
      if (ev.detail > 0 && ev.target && ev.target.closest) {
        var clickedBtn = ev.target.closest("button, [role='button']");
        if (clickedBtn && document.activeElement === clickedBtn) {
          clickedBtn.blur();
        }
      }
    });

    global.MilState.subscribe(function (state) {
      global.MilUI.renderLog(state.log);
    });
    global.MilUI.renderLog([]);

    var refreshBtn = global.MilUI.el("btn-refresh");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", function () {
        refreshStatus(false);
      });
    }

    var reloadBtn = global.MilUI.el("btn-reload-host");
    if (reloadBtn) {
      reloadBtn.addEventListener("click", function () {
        global.MilBridge.reloadHost()
          .then(function () {
            global.MilState.addLog("ok", "Reloaded host bootstrap.jsx.");
            return refreshStatus(false);
          })
          .catch(function (err) {
            var msg = (err && err.message) ? err.message : "Reload failed.";
            global.MilUI.showStatus(msg, "error");
            global.MilState.addLog("error", msg);
          });
      });
    }

    window.addEventListener("focus", function () {
      refreshStatus(true);
    });

    if (global.MilBridge.hasCEP && global.MilBridge.cs) {
      global.MilBridge.cs.addEventListener("com.adobe.csxs.events.WindowVisibilityChanged", function () {
        refreshStatus(true);
      });
    }

    refreshStatus(true);
  });
}(window));
