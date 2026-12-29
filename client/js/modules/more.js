/*
 * Mil-Extension — MORE Panel UI Module
 * Composition Settings, Duplicate Layer, Reset Transform/Anchor,
 * mounted Typography tools, and System actions (Purge Cache, Quit AE).
 */
(function (global) {
  "use strict";

  function init(panel) {
    panel.innerHTML = [
      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Composition &amp; Utility</h2>',
      '  </div>',
      '  <div class="field-grid">',
      '    <button id="btn-comp-settings" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Comp Settings</button>',
      '    <button id="btn-dup-layers" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Duplicate</button>',
      '    <button id="btn-reset-anchor" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Reset Anchor</button>',
      '    <button id="btn-more-reset-all" class="btn btn--ghost btn--sm" type="button" data-reset="all" data-action-btn="true">Reset Transform</button>',
      '  </div>',
      '  <label class="check-row"><input id="reset-keys" type="checkbox"><span>Remove existing keyframes on reset</span></label>',
      '  <div class="field-grid--3">',
      '    <button class="btn btn--ghost btn--sm" type="button" data-reset="position" data-action-btn="true">Pos</button>',
      '    <button class="btn btn--ghost btn--sm" type="button" data-reset="scale" data-action-btn="true">Scale</button>',
      '    <button class="btn btn--ghost btn--sm" type="button" data-reset="rotation" data-action-btn="true">Rot</button>',
      '  </div>',
      '  <button class="btn btn--ghost btn--full btn--sm" type="button" data-reset="opacity" data-action-btn="true">Reset Opacity</button>',
      '</article>',

      '<div id="more-discord-host" class="sub-module-stack"></div>',
      '<div id="more-type-host" class="sub-module-stack"></div>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">System</h2>',
      '  </div>',
      '  <div class="field-grid">',
      '    <button id="btn-more-purge" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Purge Cache</button>',
      '    <button id="btn-quit-ae" class="btn btn--danger btn--sm" type="button">Quit AE</button>',
      '  </div>',
      '</article>'
    ].join("\n");

    var el = global.MilUI.el;

    el("btn-comp-settings").addEventListener("click", function () {
      global.MilUI.runAction("tools.openCompSettings", {});
    });
    el("btn-dup-layers").addEventListener("click", function () {
      global.MilUI.runAction("tools.duplicateSelectedLayers", {});
    });
    el("btn-reset-anchor").addEventListener("click", function () {
      global.MilUI.runAction("layers.setAnchorPoint", { x: 0.5, y: 0.5 });
    });

    var resetBtns = panel.querySelectorAll("[data-reset]");
    for (var j = 0; j < resetBtns.length; j++) {
      resetBtns[j].addEventListener("click", function () {
        var target = this.getAttribute("data-reset");
        var removeKeys = el("reset-keys").checked;
        if (removeKeys) {
          global.MilUI.confirmDialog({
            title: "Remove Keyframes",
            body: "Resetting with 'Remove existing keyframes' will clear animated keys on selected layers. Continue?",
            confirmLabel: "Reset & Clear",
            danger: true
          }).then(function (ok) {
            if (ok) { global.MilUI.runAction("fx.resetTransforms", { target: target, removeKeys: true }); }
          });
        } else {
          global.MilUI.runAction("fx.resetTransforms", { target: target, removeKeys: false });
        }
      });
    }

    el("btn-more-purge").addEventListener("click", function () {
      global.MilUI.runAction("tools.purgeCache", {});
    });
    el("btn-quit-ae").addEventListener("click", function () {
      global.MilUI.confirmDialog({
        title: "Quit After Effects",
        body: "Close Adobe After Effects? Any unsaved project changes will trigger AE's save prompt.",
        confirmLabel: "Quit AE",
        danger: true
      }).then(function (ok) {
        if (ok) { global.MilUI.runAction("tools.quitAfterEffects", {}, { skipRefresh: true }); }
      });
    });

    if (global.MilDiscord && typeof global.MilDiscord.init === "function") {
      global.MilDiscord.init(el("more-discord-host"));
    }
    if (global.MilUI.modules.type && typeof global.MilUI.modules.type.init === "function") {
      global.MilUI.modules.type.init(el("more-type-host"));
    }
  }

  global.MilUI.modules.more = { init: init };
}(window));
