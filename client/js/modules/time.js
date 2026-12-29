/*
 * Mil-Extension — TIME Sub-Module UI (Easing Presets + Remap, Freeze & Cuts)
 * Keyframe Stretch is now a single 1-click button in Layer Tools.
 */
(function (global) {
  "use strict";

  function init(panel) {
    panel.innerHTML = [
      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Easing Presets</h2>',
      '    <span class="card-meta">Selected keys</span>',
      '  </div>',
      '  <div class="field-grid--3">',
      '    <button class="btn btn--secondary btn--sm" type="button" data-ease="smooth" data-action-btn="true">Smooth</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-ease="snapOut" data-action-btn="true">Snap Out</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-ease="whipIn" data-action-btn="true">Whip In</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-ease="heavy" data-action-btn="true">Heavy</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-ease="linear" data-action-btn="true">Linear</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-ease="hold" data-action-btn="true">Hold</button>',
      '  </div>',
      '  <div class="divider"></div>',
      '  <div class="field">',
      '    <span class="field-label">In Influence</span>',
      '    <div class="slider-row">',
      '      <input id="ease-in" type="range" min="1" max="100" value="75">',
      '      <span id="ease-in-val" class="slider-val">75%</span>',
      '    </div>',
      '  </div>',
      '  <div class="field">',
      '    <span class="field-label">Out Influence</span>',
      '    <div class="slider-row">',
      '      <input id="ease-out" type="range" min="1" max="100" value="75">',
      '      <span id="ease-out-val" class="slider-val">75%</span>',
      '    </div>',
      '  </div>',
      '  <button id="btn-ease-custom" class="btn btn--ghost btn--full btn--sm" type="button" data-action-btn="true">Apply Custom Influence</button>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Remap, Freeze &amp; Cuts</h2>',
      '  </div>',
      '  <div class="btn-row">',
      '    <button id="btn-time-remap" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Enable Remap</button>',
      '    <button id="btn-freeze-hold" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Freeze (Hold)</button>',
      '    <button id="btn-freeze-split" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Freeze (Split)</button>',
      '  </div>',
      '  <div class="btn-row">',
      '    <button id="btn-split-cti" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Split at CTI</button>',
      '    <button id="btn-split-markers" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Split at Markers</button>',
      '  </div>',
      '</article>'
    ].join("\n");

    var el = global.MilUI.el;
    var easeIn = el("ease-in");
    var easeOut = el("ease-out");
    easeIn.addEventListener("input", function () { el("ease-in-val").textContent = easeIn.value + "%"; });
    easeOut.addEventListener("input", function () { el("ease-out-val").textContent = easeOut.value + "%"; });

    var easeBtns = panel.querySelectorAll("[data-ease]");
    for (var i = 0; i < easeBtns.length; i++) {
      easeBtns[i].addEventListener("click", function () {
        global.MilUI.runAction("time.applyEasingPreset", { preset: this.getAttribute("data-ease") });
      });
    }
    el("btn-ease-custom").addEventListener("click", function () {
      global.MilUI.runAction("time.applyEasingPreset", {
        preset: "custom",
        inInfluence: parseFloat(easeIn.value),
        outInfluence: parseFloat(easeOut.value)
      });
    });

    el("btn-time-remap").addEventListener("click", function () {
      global.MilUI.runAction("time.enableTimeRemap", {});
    });
    el("btn-freeze-hold").addEventListener("click", function () {
      global.MilUI.runAction("time.freezeFrameAtCTI", { mode: "hold" });
    });
    el("btn-freeze-split").addEventListener("click", function () {
      global.MilUI.runAction("time.freezeFrameAtCTI", { mode: "split" });
    });
    el("btn-split-cti").addEventListener("click", function () {
      global.MilUI.runAction("time.splitLayers", { mode: "cti" });
    });
    el("btn-split-markers").addEventListener("click", function () {
      global.MilUI.confirmDialog({
        title: "Split at Markers",
        body: "Split selected layer(s) at every composition marker inside their duration?",
        confirmLabel: "Split Layers"
      }).then(function (ok) {
        if (ok) {
          global.MilUI.runAction("time.splitLayers", { mode: "markers" });
        }
      });
    });
  }

  global.MilUI.modules.time = { init: init };
}(window));
