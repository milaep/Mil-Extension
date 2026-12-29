/*
 * Mil-Extension — FX Panel UI Module
 */
(function (global) {
  "use strict";

  function init(panel) {
    panel.innerHTML = [
      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Expressions</h2>',
      '    <span class="card-meta">Selected props</span>',
      '  </div>',
      '  <div class="field-grid--3">',
      '    <button class="btn btn--secondary btn--sm" type="button" data-expr="loopCycle" data-action-btn="true">Loop</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-expr="loopPingpong" data-action-btn="true">PingPong</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-expr="loopOffset" data-action-btn="true">Offset</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-expr="bounce" data-action-btn="true">Bounce</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-expr="steadySpin" data-action-btn="true">Spin</button>',
      '    <button class="btn btn--danger btn--sm" type="button" data-expr="clear" data-action-btn="true">Clear</button>',
      '  </div>',
      '  <div class="divider"></div>',
      '  <div class="field-grid">',
      '    <div class="field">',
      '      <label class="field-label" for="expr-freq">Wiggle Freq</label>',
      '      <input id="expr-freq" class="input" type="number" step="0.5" value="3">',
      '    </div>',
      '    <div class="field">',
      '      <label class="field-label" for="expr-amp">Wiggle Amp</label>',
      '      <input id="expr-amp" class="input" type="number" step="1" value="20">',
      '    </div>',
      '  </div>',
      '  <button id="btn-wiggle" class="btn btn--ghost btn--full btn--sm" type="button" data-action-btn="true">Apply Wiggle</button>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Reset Transforms</h2>',
      '  </div>',
      '  <label class="check-row"><input id="reset-keys" type="checkbox"><span>Remove existing keyframes on reset</span></label>',
      '  <div class="field-grid--3">',
      '    <button class="btn btn--secondary btn--sm" type="button" data-reset="position" data-action-btn="true">Pos</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-reset="scale" data-action-btn="true">Scale</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-reset="rotation" data-action-btn="true">Rot</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-reset="opacity" data-action-btn="true">Opacity</button>',
      '    <button class="btn btn--ghost btn--sm" type="button" data-reset="all" data-action-btn="true" style="grid-column: span 2;">Reset All</button>',
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Batch Rename</h2>',
      '  </div>',
      '  <div class="field-grid">',
      '    <div class="field"><label class="field-label" for="rn-find">Find</label><input id="rn-find" class="input" type="text"></div>',
      '    <div class="field"><label class="field-label" for="rn-replace">Replace</label><input id="rn-replace" class="input" type="text"></div>',
      '    <div class="field"><label class="field-label" for="rn-prefix">Prefix</label><input id="rn-prefix" class="input" type="text"></div>',
      '    <div class="field"><label class="field-label" for="rn-suffix">Suffix</label><input id="rn-suffix" class="input" type="text"></div>',
      '  </div>',
      '  <div class="field">',
      '    <label class="field-label" for="rn-base">Override Base Name (optional)</label>',
      '    <input id="rn-base" class="input" type="text" placeholder="Leave blank to keep original">',
      '  </div>',
      '  <label class="check-row"><input id="rn-seq" type="checkbox"><span>Append numbered sequence (_01, _02...)</span></label>',
      '  <div id="rn-preview" class="preview-box is-hidden"></div>',
      '  <div class="btn-row">',
      '    <button id="btn-rn-preview" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Preview</button>',
      '    <button id="btn-rn-apply" class="btn btn--primary btn--sm" type="button" data-action-btn="true">Rename</button>',
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Project Cleanup</h2>',
      '  </div>',
      '  <div class="btn-row">',
      '    <button id="btn-org-bins" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Organize Bins</button>',
      '    <button id="btn-purge-unused" class="btn btn--danger btn--sm" type="button" data-action-btn="true">Delete Unused</button>',
      '  </div>',
      '</article>'
    ].join("\n");

    var el = global.MilUI.el;

    var exprBtns = panel.querySelectorAll("[data-expr]");
    for (var i = 0; i < exprBtns.length; i++) {
      exprBtns[i].addEventListener("click", function () {
        global.MilUI.runAction("fx.applyExpression", { kind: this.getAttribute("data-expr") });
      });
    }

    el("btn-wiggle").addEventListener("click", function () {
      global.MilUI.runAction("fx.applyExpression", {
        kind: "wiggle",
        freq: parseFloat(el("expr-freq").value),
        amp: parseFloat(el("expr-amp").value)
      });
    });

    var resetBtns = panel.querySelectorAll("[data-reset]");
    for (var j = 0; j < resetBtns.length; j++) {
      resetBtns[j].addEventListener("click", function () {
        var target = this.getAttribute("data-reset");
        var removeKeys = el("reset-keys").checked;
        if (removeKeys) {
          global.MilUI.confirmDialog({
            title: "Remove Keyframes",
            body: "Resetting with 'Remove existing keyframes' will clear animated keys on the selected layers. Continue?",
            confirmLabel: "Reset & Clear",
            danger: true
          }).then(function (ok) {
            if (ok) {
              global.MilUI.runAction("fx.resetTransforms", { target: target, removeKeys: true });
            }
          });
        } else {
          global.MilUI.runAction("fx.resetTransforms", { target: target, removeKeys: false });
        }
      });
    }

    function getRenamePayload() {
      return {
        find: el("rn-find").value,
        replace: el("rn-replace").value,
        prefix: el("rn-prefix").value,
        suffix: el("rn-suffix").value,
        baseName: el("rn-base").value,
        addSequence: el("rn-seq").checked,
        startNum: 1
      };
    }

    el("btn-rn-preview").addEventListener("click", function () {
      global.MilUI.runAction("fx.previewBatchRename", getRenamePayload(), { skipRefresh: true }).then(function (res) {
        var box = el("rn-preview");
        if (!res || !res.data || !res.data.rows) {
          box.classList.add("is-hidden");
          return;
        }
        var lines = [];
        for (var r = 0; r < res.data.rows.length; r++) {
          var row = res.data.rows[r];
          lines.push(row.from + " -> " + row.to);
        }
        box.textContent = lines.join("\n");
        box.classList.remove("is-hidden");
      });
    });

    el("btn-rn-apply").addEventListener("click", function () {
      global.MilUI.runAction("fx.batchRename", getRenamePayload()).then(function () {
        el("rn-preview").classList.add("is-hidden");
      });
    });

    el("btn-org-bins").addEventListener("click", function () {
      global.MilUI.runAction("fx.organizeBins", {});
    });

    el("btn-purge-unused").addEventListener("click", function () {
      global.MilBridge.invoke("fx.countUnusedFootage", {})
        .then(function (res) {
          var count = res.data ? res.data.count : 0;
          if (count === 0) {
            global.MilUI.showStatus("No unused footage items found.", "muted");
            return;
          }
          global.MilUI.confirmDialog({
            title: "Delete Unused Footage",
            body: "Permanently remove " + count + " unused footage item(s) from the Project panel? (Undoable with Ctrl+Z.)",
            confirmLabel: "Delete " + count,
            danger: true
          }).then(function (ok) {
            if (ok) {
              global.MilUI.runAction("fx.purgeUnusedFootage", {});
            }
          });
        })
        .catch(function (err) {
          global.MilUI.showStatus(err.message || "Failed to inspect project.", "error");
        });
    });
  }

  global.MilUI.modules.fx = { init: init };
}(window));
