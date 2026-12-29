/*
 * Mil-Extension — LAYER Panel UI Module
 * Combines Quick Reverse modal, Precomp, CC Repetile (888/Unfold), Motion Blur,
 * Quick Create, Timeline tools (Sequence, Rename Texts, Align Start/End to Work Area),
 * and reuses Time module (Keyframe Stretch, Easing, Remap/Freeze, Beat Markers).
 */
(function (global) {
  "use strict";

  var reverseList = [];

  function ensureReverseModal() {
    var existing = document.getElementById("quick-reverse-modal");
    if (existing) { return existing; }

    var backdrop = document.createElement("div");
    backdrop.id = "quick-reverse-modal";
    backdrop.className = "modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.innerHTML = [
      '<div class="modal-card modal-card--wide">',
      '  <div class="card-header">',
      '    <h2 class="modal-title">Quick Reverse</h2>',
      '    <button id="btn-qr-close-x" class="icon-btn" type="button" aria-label="Close">×</button>',
      '  </div>',
      '  <p class="note">Click a preset to apply it and auto-stretch its keyframes to the clip (graph-preserving).</p>',
      '  <div id="qr-grid" class="qr-grid"></div>',
      '  <div class="modal-actions">',
      '    <button id="btn-qr-add" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Add Reverse .ffx</button>',
      '    <button id="btn-qr-close" class="btn btn--primary btn--sm" type="button">Close</button>',
      '  </div>',
      '</div>'
    ].join("\n");
    document.body.appendChild(backdrop);

    function close() { backdrop.classList.remove("is-open"); }
    backdrop.querySelector("#btn-qr-close-x").addEventListener("click", close);
    backdrop.querySelector("#btn-qr-close").addEventListener("click", close);
    backdrop.addEventListener("click", function (ev) { if (ev.target === backdrop) { close(); } });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && backdrop.classList.contains("is-open")) { close(); }
    });
    backdrop.querySelector("#btn-qr-add").addEventListener("click", function () {
      global.MilUI.runAction("tools.addReversePreset", {}, { skipRefresh: true }).then(loadReversePresets);
    });

    return backdrop;
  }

  function renderReverseGrid() {
    var grid = document.getElementById("qr-grid");
    if (!grid) { return; }
    grid.innerHTML = "";
    if (!reverseList.length) {
      var empty = document.createElement("div");
      empty.className = "empty-state";
      empty.style.gridColumn = "1 / -1";
      empty.textContent = "No reverse presets saved yet. Click 'Add Reverse .ffx' to add your Twixtor/reverse presets.";
      grid.appendChild(empty);
      return;
    }

    for (var i = 0; i < reverseList.length; i++) {
      (function (preset) {
        var tile = document.createElement("div");
        tile.className = "qr-tile";

        var applyBtn = document.createElement("button");
        applyBtn.type = "button";
        applyBtn.className = "qr-tile-btn";
        applyBtn.disabled = !preset.exists;
        applyBtn.title = preset.exists ? ("Apply " + preset.name + " & stretch to clip") : ("Missing file: " + preset.path);
        applyBtn.textContent = preset.name;
        applyBtn.addEventListener("click", function () {
          global.MilUI.runAction("tools.applyReversePreset", { path: preset.path }).then(function (res) {
            if (res) {
              var m = document.getElementById("quick-reverse-modal");
              if (m) { m.classList.remove("is-open"); }
            }
          });
        });

        var del = document.createElement("button");
        del.type = "button";
        del.className = "qr-tile-del";
        del.textContent = "×";
        del.title = "Remove reverse preset";
        del.addEventListener("click", function (ev) {
          ev.stopPropagation();
          global.MilUI.runAction("tools.removeReversePreset", { path: preset.path }, { skipRefresh: true }).then(loadReversePresets);
        });

        tile.appendChild(applyBtn);
        tile.appendChild(del);
        grid.appendChild(tile);
      }(reverseList[i]));
    }
  }

  function loadReversePresets() {
    if (!global.MilBridge.hasCEP) {
      renderReverseGrid();
      return;
    }
    global.MilBridge.invoke("tools.listReversePresets", {})
      .then(function (res) {
        reverseList = (res.data && res.data.presets) ? res.data.presets : [];
        renderReverseGrid();
      })
      .catch(function () {
        renderReverseGrid();
      });
  }

  function openQuickReverse() {
    var modal = ensureReverseModal();
    modal.classList.add("is-open");
    loadReversePresets();
  }

  function init(panel) {
    panel.innerHTML = [
      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Layer Tools</h2>',
      '  </div>',
      '  <div class="field-grid">',
      '    <button id="btn-quick-reverse" class="btn btn--primary btn--sm" type="button" data-action-btn="true">Quick Reverse</button>',
      '    <button id="btn-cc-repetile" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">CC Repetile</button>',
      '    <button id="btn-pc-each" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Pre-Comp Each</button>',
      '    <button id="btn-pc-all" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Pre-Comp All</button>',
      '    <button id="btn-unprecomp" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Un-Precomp</button>',
      '    <button id="btn-stretch-clip" class="btn btn--ghost btn--sm" type="button" data-action-btn="true">Stretch Keyframes</button>',
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Create</h2>',
      '    <span class="card-meta">Matches selection</span>',
      '  </div>',
      '  <div class="field-grid">',
      '    <button class="btn btn--secondary btn--sm" type="button" data-create="null" data-action-btn="true">Add Null</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-create="adjustment" data-action-btn="true">Add Adjustment</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-create="camera" data-action-btn="true">3D Camera</button>',
      '    <div class="input-inline">',
      '      <input id="solid-color" class="input" type="text" value="#0A0A0A" maxlength="7" aria-label="Solid hex color">',
      '      <button class="btn btn--secondary btn--sm" type="button" data-create="solid" data-action-btn="true">Solid</button>',
      '    </div>',
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Timeline</h2>',
      '    <span class="card-meta">Work Area</span>',
      '  </div>',
      '  <div class="field-grid">',
      '    <button id="btn-align-start" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Align Start</button>',
      '    <button id="btn-align-end" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Align End</button>',
      '  </div>',
      '  <div class="field-grid">',
      '    <div class="field">',
      '      <label class="field-label" for="seq-gap">Gap (frames)</label>',
      '      <input id="seq-gap" class="input" type="number" step="1" value="0">',
      '    </div>',
      '    <div class="field">',
      '      <label class="field-label" for="seq-order">Order</label>',
      '      <select id="seq-order" class="select">',
      '        <option value="selection">Selection Order</option>',
      '        <option value="topDown">Top to Bottom</option>',
      '        <option value="bottomUp">Bottom to Top</option>',
      '      </select>',
      '    </div>',
      '  </div>',
      '  <button id="btn-sequence" class="btn btn--secondary btn--full btn--sm" type="button" data-action-btn="true">Sequence Layers</button>',
      '</article>',

      '<div id="layer-time-host" class="sub-module-stack"></div>'
    ].join("\n");

    var el = global.MilUI.el;
    ensureReverseModal();

    el("btn-quick-reverse").addEventListener("click", openQuickReverse);
    el("btn-cc-repetile").addEventListener("click", function () {
      global.MilUI.runAction("tools.applyCCRepetile", {});
    });
    el("btn-pc-each").addEventListener("click", function () {
      global.MilUI.runAction("layers.smartPrecompose", { mode: "individual", trim: true, moveAllAttributes: true });
    });
    el("btn-pc-all").addEventListener("click", function () {
      global.MilUI.runAction("layers.smartPrecompose", { mode: "group", trim: true, moveAllAttributes: true });
    });
    el("btn-unprecomp").addEventListener("click", function () {
      global.MilUI.runAction("layers.unPrecompose", {}, { pendingText: "Un-precomposing..." });
    });
    el("btn-stretch-clip").addEventListener("click", function () {
      global.MilUI.runAction("time.stretchKeyframes", {
        mode: "layer",
        scope: "selected",
        timingMode: "group",
        snapToFrames: false
      }, { pendingText: "Stretching keyframes..." });
    });

    var createBtns = panel.querySelectorAll("[data-create]");
    for (var j = 0; j < createBtns.length; j++) {
      createBtns[j].addEventListener("click", function () {
        global.MilUI.runAction("layers.quickCreate", {
          kind: this.getAttribute("data-create"),
          color: el("solid-color").value
        });
      });
    }

    el("btn-align-start").addEventListener("click", function () {
      global.MilUI.runAction("tools.alignStartEndWorkArea", { edge: "start" });
    });
    el("btn-align-end").addEventListener("click", function () {
      global.MilUI.runAction("tools.alignStartEndWorkArea", { edge: "end" });
    });
    el("btn-sequence").addEventListener("click", function () {
      global.MilUI.runAction("layers.sequenceLayers", {
        gapFrames: parseFloat(el("seq-gap").value),
        order: el("seq-order").value
      });
    });

    // Mount existing Time tools (Keyframe Stretch, Easing, Remap/Freeze, Beat Markers)
    if (global.MilUI.modules.time && typeof global.MilUI.modules.time.init === "function") {
      global.MilUI.modules.time.init(el("layer-time-host"));
    }
  }

  global.MilLayer = { openQuickReverse: openQuickReverse };
  global.MilUI.modules.layer = { init: init };
}(window));
