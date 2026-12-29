/*
 * Mil-Extension — PROJECT Panel UI Module
 * Render Current Frame, Scene Edit Detection, Organize Files,
 * separate Delete Unused Comps / Delete Unused Media, Project Transfer, Favourite Visuals.
 */
(function (global) {
  "use strict";

  var visuals = [];

  function init(panel) {
    panel.innerHTML = [
      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Render & Utility</h2>',
      '  </div>',
      '  <div class="field-grid">',
      '    <button id="btn-render-frame" class="btn btn--primary btn--sm" type="button" data-action-btn="true">Render Frame</button>',
      '    <button id="btn-scene-detect" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Scene Edit Detect</button>',
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Project Cleanup</h2>',
      '  </div>',
      '  <button id="btn-proj-organize" class="btn btn--secondary btn--full btn--sm" type="button" data-action-btn="true">Organize Files</button>',
      '  <div class="field-grid">',
      '    <button id="btn-del-unused-comps" class="btn btn--danger btn--sm" type="button" data-action-btn="true">Unused Comps</button>',
      '    <button id="btn-del-unused-media" class="btn btn--danger btn--sm" type="button" data-action-btn="true">Unused Media</button>',
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Project Transfer</h2>',
      '    <span class="card-meta">via transfer.aep</span>',
      '  </div>',
      '  <p class="note">Copies selected Project panel folders or precomps to a transfer file so you can paste them into another project.</p>',
      '  <div class="field-grid">',
      '    <button id="btn-proj-copy" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Copy Items</button>',
      '    <button id="btn-proj-paste" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Paste Items</button>',
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Favourite Visuals</h2>',
      '    <span id="vis-count" class="card-meta">0 saved</span>',
      '  </div>',
      '  <div id="vis-list" class="item-list"></div>',
      '  <button id="btn-vis-add" class="btn btn--secondary btn--full btn--sm" type="button" data-action-btn="true">+ Add Media / Overlay</button>',
      '</article>'
    ].join("\n");

    var el = global.MilUI.el;

    el("btn-render-frame").addEventListener("click", function () {
      global.MilUI.runAction("tools.renderCurrentFrame", {});
    });
    el("btn-scene-detect").addEventListener("click", function () {
      global.MilUI.runAction("tools.sceneEditDetection", {});
    });
    el("btn-proj-organize").addEventListener("click", function () {
      global.MilUI.runAction("fx.organizeBins", {});
    });

    el("btn-del-unused-comps").addEventListener("click", function () {
      global.MilBridge.invoke("tools.countUnusedComps", {})
        .then(function (res) {
          var d = res.data || {};
          if (!d.count) {
            global.MilUI.showStatus("No unused compositions found.", "muted");
            return;
          }
          var names = (d.names && d.names.length)
            ? (" Comps: " + d.names.join(", ") + (d.count > d.names.length ? "..." : "") + ".")
            : "";
          global.MilUI.confirmDialog({
            title: "Delete Unused Comps",
            body: "Remove " + d.count + " unused composition(s)? Your active comp is kept." + names + " Undoable with Ctrl+Z.",
            confirmLabel: "Delete " + d.count,
            danger: true
          }).then(function (ok) {
            if (ok) { global.MilUI.runAction("tools.purgeUnusedComps", {}); }
          });
        })
        .catch(function (err) {
          global.MilUI.showStatus((err && err.message) ? err.message : "Failed to inspect comps.", "error");
        });
    });

    el("btn-del-unused-media").addEventListener("click", function () {
      global.MilBridge.invoke("fx.countUnusedFootage", {})
        .then(function (res) {
          var count = (res.data && res.data.count) ? res.data.count : 0;
          if (!count) {
            global.MilUI.showStatus("No unused footage items found.", "muted");
            return;
          }
          global.MilUI.confirmDialog({
            title: "Delete Unused Media",
            body: "Remove " + count + " unused footage item(s) from the Project panel? Undoable with Ctrl+Z.",
            confirmLabel: "Delete " + count,
            danger: true
          }).then(function (ok) {
            if (ok) { global.MilUI.runAction("fx.purgeUnusedFootage", {}); }
          });
        })
        .catch(function (err) {
          global.MilUI.showStatus((err && err.message) ? err.message : "Failed to inspect media.", "error");
        });
    });

    el("btn-proj-copy").addEventListener("click", function () {
      global.MilBridge.invoke("tools.checkProjectTransferState", {})
        .then(function (res) {
          var d = res.data || {};
          if (!d.selectionCount) {
            global.MilUI.showStatus("Select folders or precomps in the Project panel first.", "error");
            return;
          }
          if (!d.hasFile) {
            global.MilUI.showStatus("Save your project once before copying items.", "error");
            return;
          }
          var proceed = function () {
            global.MilUI.runAction("tools.copyProjectItems", {}, { pendingText: "Exporting transfer.aep..." });
          };
          if (d.dirty) {
            global.MilUI.confirmDialog({
              title: "Save Before Copy",
              body: "Your project has unsaved changes. Save the current project so it can be cleanly reopened after exporting the selected items?",
              confirmLabel: "Save & Copy"
            }).then(function (ok) { if (ok) { proceed(); } });
          } else {
            proceed();
          }
        })
        .catch(function (err) {
          global.MilUI.showStatus((err && err.message) ? err.message : "Transfer check failed.", "error");
        });
    });

    el("btn-proj-paste").addEventListener("click", function () {
      global.MilUI.runAction("tools.pasteProjectItems", {}, { pendingText: "Importing transfer.aep..." });
    });

    function renderVisuals() {
      var listEl = el("vis-list");
      el("vis-count").textContent = visuals.length + " saved";
      listEl.innerHTML = "";
      if (!visuals.length) {
        var empty = document.createElement("div");
        empty.className = "empty-state";
        empty.textContent = "No visuals saved yet. Add overlays, images, clips, or SFX files.";
        listEl.appendChild(empty);
        return;
      }
      for (var i = 0; i < visuals.length; i++) {
        (function (v) {
          var row = document.createElement("div");
          row.className = "list-item";

          var main = document.createElement("div");
          main.className = "list-item-main";
          var title = document.createElement("div");
          title.className = "list-item-title";
          title.textContent = v.name;
          var sub = document.createElement("div");
          sub.className = "list-item-sub";
          sub.textContent = v.exists ? v.path : ("Missing: " + v.path);
          main.appendChild(title);
          main.appendChild(sub);

          var impBtn = document.createElement("button");
          impBtn.type = "button";
          impBtn.className = "btn btn--primary btn--sm";
          impBtn.textContent = "Add";
          impBtn.disabled = !v.exists;
          impBtn.addEventListener("click", function () {
            global.MilUI.runAction("tools.importVisualToComp", { path: v.path });
          });

          var delBtn = document.createElement("button");
          delBtn.type = "button";
          delBtn.className = "btn btn--secondary btn--sm";
          delBtn.textContent = "×";
          delBtn.title = "Remove from list";
          delBtn.addEventListener("click", function () {
            global.MilUI.runAction("tools.removeVisual", { path: v.path }, { skipRefresh: true }).then(loadVisuals);
          });

          row.appendChild(main);
          row.appendChild(impBtn);
          row.appendChild(delBtn);
          listEl.appendChild(row);
        }(visuals[i]));
      }
    }

    function loadVisuals() {
      if (!global.MilBridge.hasCEP) {
        renderVisuals();
        return;
      }
      global.MilBridge.invoke("tools.listVisuals", {})
        .then(function (res) {
          visuals = (res.data && res.data.items) ? res.data.items : [];
          renderVisuals();
        })
        .catch(renderVisuals);
    }

    el("btn-vis-add").addEventListener("click", function () {
      global.MilUI.runAction("tools.addVisualFile", {}, { skipRefresh: true }).then(loadVisuals);
    });

    loadVisuals();
  }

  global.MilUI.modules.project = { init: init };
}(window));
