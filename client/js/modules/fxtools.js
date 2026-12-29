/*
 * Mil-Extension — FX Panel UI Module
 * Effect Clipboard (Copy/Paste All or Selected FX), Remove Effects, Fix Lag & Cache,
 * Expressions, Batch Rename, plus mounted Presets & Expression Snippets.
 */
(function (global) {
  "use strict";

  function init(panel) {
    panel.innerHTML = [
      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Effect Tools</h2>',
      '  </div>',
      '  <div class="field-grid">',
      '    <button id="btn-fx-copy-all" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Copy All FX</button>',
      '    <button id="btn-fx-copy-sel" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Copy Sel FX</button>',
      '    <button id="btn-fx-paste" class="btn btn--primary btn--sm" type="button" data-action-btn="true">Paste FX</button>',
      '    <button id="btn-fx-remove" class="btn btn--danger btn--sm" type="button" data-action-btn="true">Remove FX</button>',
      '  </div>',
      '  <button id="btn-fx-purge-cache" class="btn btn--ghost btn--full btn--sm" type="button" data-action-btn="true">Fix Lag &amp; Purge Cache</button>',
      '</article>',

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
      '    <div class="field"><label class="field-label" for="expr-freq">Wiggle Freq</label><input id="expr-freq" class="input" type="number" step="0.5" value="3"></div>',
      '    <div class="field"><label class="field-label" for="expr-amp">Wiggle Amp</label><input id="expr-amp" class="input" type="number" step="1" value="20"></div>',
      '  </div>',
      '  <button id="btn-wiggle" class="btn btn--ghost btn--full btn--sm" type="button" data-action-btn="true">Apply Wiggle</button>',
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
      '  <div class="field"><label class="field-label" for="rn-base">Override Base Name (optional)</label><input id="rn-base" class="input" type="text" placeholder="Leave blank to keep original"></div>',
      '  <label class="check-row"><input id="rn-seq" type="checkbox"><span>Append numbered sequence (_01, _02...)</span></label>',
      '  <div id="rn-preview" class="preview-box is-hidden"></div>',
      '  <div class="btn-row">',
      '    <button id="btn-rn-preview" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Preview</button>',
      '    <button id="btn-rn-apply" class="btn btn--primary btn--sm" type="button" data-action-btn="true">Rename</button>',
      '  </div>',
      '</article>',

      '<div id="fx-presets-host" class="sub-module-stack"></div>'
    ].join("\n");

    var el = global.MilUI.el;

    el("btn-fx-copy-all").addEventListener("click", function () {
      global.MilUI.runAction("tools.copyEffects", { mode: "all" });
    });
    el("btn-fx-copy-sel").addEventListener("click", function () {
      global.MilUI.runAction("tools.copyEffects", { mode: "selected" });
    });
    el("btn-fx-paste").addEventListener("click", function () {
      global.MilUI.runAction("tools.pasteEffects", {});
    });
    el("btn-fx-remove").addEventListener("click", function () {
      global.MilUI.confirmDialog({
        title: "Remove All Effects",
        body: "Remove every effect on the selected layer(s)? (Undoable with Ctrl+Z.)",
        confirmLabel: "Remove Effects",
        danger: true
      }).then(function (ok) {
        if (ok) { global.MilUI.runAction("tools.removeEffects", {}); }
      });
    });
    el("btn-fx-purge-cache").addEventListener("click", function () {
      global.MilUI.runAction("tools.purgeCache", {});
    });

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
          lines.push(res.data.rows[r].from + " -> " + res.data.rows[r].to);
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

    if (global.MilUI.modules.presets && typeof global.MilUI.modules.presets.init === "function") {
      global.MilUI.modules.presets.init(el("fx-presets-host"));
    }
  }

  global.MilUI.modules.fxtools = { init: init };
}(window));
