/*
 * Mil-Extension — PRESETS Panel UI Module
 */
(function (global) {
  "use strict";

  var cached = { presets: [], snippets: [] };

  function escapeText(str) {
    return String(str || "");
  }

  function init(panel) {
    panel.innerHTML = [
      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">FFX Presets</h2>',
      '    <span id="preset-count" class="card-meta">0 saved</span>',
      '  </div>',
      '  <input id="preset-search" class="input" type="text" placeholder="Filter presets...">',
      '  <label class="check-row">',
      '    <input id="preset-autostretch" type="checkbox" checked>',
      '    <span>Auto-stretch applied keyframes to clip (graph-preserving)</span>',
      '  </label>',
      '  <div id="preset-list" class="item-list"></div>',
      '  <div class="btn-row">',
      '    <button id="btn-preset-add" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Add .ffx</button>',
      '    <button id="btn-preset-folder" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Import Folder</button>',
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Expression Snippets</h2>',
      '    <span id="snippet-count" class="card-meta">0 saved</span>',
      '  </div>',
      '  <div class="field">',
      '    <label class="field-label" for="snip-name">Name</label>',
      '    <input id="snip-name" class="input" type="text" placeholder="e.g. Flicker Opacity">',
      '  </div>',
      '  <div class="field">',
      '    <label class="field-label" for="snip-code">Expression</label>',
      '    <textarea id="snip-code" class="textarea" placeholder="wiggle(6, 25);"></textarea>',
      '  </div>',
      '  <button id="btn-snip-save" class="btn btn--primary btn--full btn--sm" type="button" data-action-btn="true">Save Snippet</button>',
      '  <div class="divider"></div>',
      '  <div id="snippet-list" class="item-list"></div>',
      '</article>'
    ].join("\n");

    var el = global.MilUI.el;

    function renderPresets() {
      var listEl = el("preset-list");
      var q = String(el("preset-search").value || "").toLowerCase();
      el("preset-count").textContent = cached.presets.length + " saved";
      listEl.innerHTML = "";

      var filtered = [];
      for (var i = 0; i < cached.presets.length; i++) {
        var p = cached.presets[i];
        if (!q || p.name.toLowerCase().indexOf(q) !== -1) {
          filtered.push(p);
        }
      }

      if (!filtered.length) {
        var empty = document.createElement("div");
        empty.className = "empty-state";
        empty.textContent = cached.presets.length
          ? "No presets match your filter."
          : "No .ffx presets added yet. Click Add .ffx or Import Folder.";
        listEl.appendChild(empty);
        return;
      }

      for (var j = 0; j < filtered.length; j++) {
        (function (preset) {
          var row = document.createElement("div");
          row.className = "list-item";

          var main = document.createElement("div");
          main.className = "list-item-main";
          var title = document.createElement("div");
          title.className = "list-item-title";
          title.textContent = escapeText(preset.name);
          var sub = document.createElement("div");
          sub.className = "list-item-sub";
          sub.textContent = preset.exists ? preset.path : "Missing file: " + preset.path;
          main.appendChild(title);
          main.appendChild(sub);

          var applyBtn = document.createElement("button");
          applyBtn.type = "button";
          applyBtn.className = "btn btn--primary btn--sm";
          applyBtn.textContent = "Apply";
          applyBtn.disabled = !preset.exists;
          applyBtn.addEventListener("click", function () {
            global.MilUI.runAction("presets.applyPreset", {
              path: preset.path,
              autoStretch: el("preset-autostretch").checked,
              stretchMode: "layer"
            });
          });

          var delBtn = document.createElement("button");
          delBtn.type = "button";
          delBtn.className = "btn btn--secondary btn--sm";
          delBtn.textContent = "×";
          delBtn.title = "Remove from favorites";
          delBtn.addEventListener("click", function () {
            global.MilUI.runAction("presets.removePreset", { path: preset.path }, { skipRefresh: true }).then(loadList);
          });

          row.appendChild(main);
          row.appendChild(applyBtn);
          row.appendChild(delBtn);

          row.title = "Right-click to pin to Favorites";
          row.addEventListener("contextmenu", function (ev) {
            ev.preventDefault();
            if (!global.MilFavorites) { return; }
            var favId = "preset_" + preset.path.toLowerCase().replace(/[^a-z0-9]+/g, "_");
            var already = global.MilFavorites.hasId(favId);
            var menu = [
              {
                label: already ? "Update in Favorites" : "Add to Favorites",
                onClick: function () {
                  global.MilFavorites.addItem({
                    id: favId,
                    kind: "preset",
                    tag: "FFX",
                    label: preset.name,
                    path: preset.path,
                    autoStretch: false
                  });
                }
              },
              {
                label: "Add to Favorites (Auto-Stretch)",
                onClick: function () {
                  global.MilFavorites.addItem({
                    id: favId,
                    kind: "preset",
                    tag: "FFX+",
                    label: preset.name,
                    path: preset.path,
                    autoStretch: true
                  });
                }
              }
            ];
            if (already) {
              menu.push({
                label: "Remove from Favorites",
                danger: true,
                onClick: function () { global.MilFavorites.removeItem(favId); }
              });
            }
            global.MilUI.showContextMenu(ev.clientX, ev.clientY, menu);
          });

          listEl.appendChild(row);
        }(filtered[j]));
      }
    }

    function renderSnippets() {
      var listEl = el("snippet-list");
      el("snippet-count").textContent = cached.snippets.length + " saved";
      listEl.innerHTML = "";

      if (!cached.snippets.length) {
        var empty = document.createElement("div");
        empty.className = "empty-state";
        empty.textContent = "No saved expressions yet. Enter a name and code above.";
        listEl.appendChild(empty);
        return;
      }

      for (var i = 0; i < cached.snippets.length; i++) {
        (function (snip) {
          var row = document.createElement("div");
          row.className = "list-item";

          var main = document.createElement("div");
          main.className = "list-item-main";
          var title = document.createElement("div");
          title.className = "list-item-title";
          title.textContent = snip.name;
          var sub = document.createElement("div");
          sub.className = "list-item-sub";
          sub.textContent = snip.code.replace(/\s+/g, " ").slice(0, 48);
          main.appendChild(title);
          main.appendChild(sub);

          var applyBtn = document.createElement("button");
          applyBtn.type = "button";
          applyBtn.className = "btn btn--secondary btn--sm";
          applyBtn.textContent = "Apply";
          applyBtn.addEventListener("click", function () {
            global.MilUI.runAction("fx.applyExpression", { kind: "custom", code: snip.code });
          });

          var delBtn = document.createElement("button");
          delBtn.type = "button";
          delBtn.className = "btn btn--secondary btn--sm";
          delBtn.textContent = "×";
          delBtn.title = "Delete snippet";
          delBtn.addEventListener("click", function () {
            global.MilUI.runAction("presets.removeSnippet", { name: snip.name }, { skipRefresh: true }).then(loadList);
          });

          row.appendChild(main);
          row.appendChild(applyBtn);
          row.appendChild(delBtn);

          row.title = "Right-click to pin snippet to Favorites";
          row.addEventListener("contextmenu", function (ev) {
            ev.preventDefault();
            if (!global.MilFavorites) { return; }
            var favId = "snip_" + String(snip.name).toLowerCase().replace(/[^a-z0-9]+/g, "_");
            var already = global.MilFavorites.hasId(favId);
            var menu = [
              {
                label: already ? "Update in Favorites" : "Add to Favorites",
                onClick: function () {
                  global.MilFavorites.addItem({
                    id: favId,
                    kind: "action",
                    tag: "EXPR",
                    label: snip.name,
                    route: "fx.applyExpression",
                    payload: { kind: "custom", code: snip.code }
                  });
                }
              }
            ];
            if (already) {
              menu.push({
                label: "Remove from Favorites",
                danger: true,
                onClick: function () { global.MilFavorites.removeItem(favId); }
              });
            }
            global.MilUI.showContextMenu(ev.clientX, ev.clientY, menu);
          });

          listEl.appendChild(row);
        }(cached.snippets[i]));
      }
    }

    function loadList() {
      if (!global.MilBridge.hasCEP) {
        renderPresets();
        renderSnippets();
        return;
      }
      global.MilBridge.invoke("presets.listAll", {})
        .then(function (res) {
          cached.presets = (res.data && res.data.presets) ? res.data.presets : [];
          cached.snippets = (res.data && res.data.snippets) ? res.data.snippets : [];
          renderPresets();
          renderSnippets();
        })
        .catch(function () {
          renderPresets();
          renderSnippets();
        });
    }

    el("preset-search").addEventListener("input", renderPresets);

    el("btn-preset-add").addEventListener("click", function () {
      global.MilUI.runAction("presets.addPresetFile", {}, { skipRefresh: true }).then(loadList);
    });
    el("btn-preset-folder").addEventListener("click", function () {
      global.MilUI.runAction("presets.addPresetFolder", {}, { skipRefresh: true }).then(loadList);
    });
    el("btn-snip-save").addEventListener("click", function () {
      global.MilUI.runAction("presets.saveSnippet", {
        name: el("snip-name").value,
        code: el("snip-code").value
      }, { skipRefresh: true }).then(function (res) {
        if (res) {
          el("snip-name").value = "";
          el("snip-code").value = "";
          loadList();
        }
      });
    });

    loadList();
  }

  global.MilUI.modules.presets = { init: init };
}(window));
