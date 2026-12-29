/*
 * Mil-Extension — ALIGN Panel UI Module
 * Comp Align 3x3, Anchor Point 3x3, Scale to Comp, Trim, Quick Split, Align to Markers.
 */
(function (global) {
  "use strict";

  function buildGridButtons(dataAttr, prefixTitle) {
    var labels = [
      [0, 0, "Top Left"], [0.5, 0, "Top"], [1, 0, "Top Right"],
      [0, 0.5, "Left"], [0.5, 0.5, "Center"], [1, 0.5, "Right"],
      [0, 1, "Bottom Left"], [0.5, 1, "Bottom"], [1, 1, "Bottom Right"]
    ];
    return labels.map(function (item) {
      return '<button class="anchor-cell ' + dataAttr + '" type="button" data-x="' + item[0] + '" data-y="' + item[1] + '" title="' + prefixTitle + ': ' + item[2] + '" data-action-btn="true"><span class="anchor-dot"></span></button>';
    }).join("\n");
  }

  function init(panel) {
    panel.innerHTML = [
      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Comp Align</h2>',
      '    <span class="card-meta">Layer bounds</span>',
      '  </div>',
      '  <div class="anchor-grid" role="group" aria-label="9-point comp alignment">',
      buildGridButtons("comp-align-cell", "Comp Align"),
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Anchor Point</h2>',
      '    <span class="card-meta">Keeps Position</span>',
      '  </div>',
      '  <div class="anchor-grid" role="group" aria-label="9-point anchor point">',
      buildGridButtons("anchor-cell", "Anchor"),
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Scale to Comp</h2>',
      '  </div>',
      '  <div class="field-grid--3">',
      '    <button class="btn btn--secondary btn--sm" type="button" data-tf="fitWidth" data-action-btn="true">Fit Width</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-tf="fitHeight" data-action-btn="true">Fit Height</button>',
      '    <button class="btn btn--primary btn--sm" type="button" data-tf="fitFill" data-action-btn="true">Fit Comp</button>',
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Timing & Trim</h2>',
      '  </div>',
      '  <div class="field-grid">',
      '    <button id="btn-align-split" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Quick Split</button>',
      '    <button id="btn-align-markers" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">Align to Markers</button>',
      '  </div>',
      '  <div class="field-grid--3">',
      '    <button class="btn btn--ghost btn--sm" type="button" data-tf="workArea" data-action-btn="true">Work Area</button>',
      '    <button class="btn btn--ghost btn--sm" type="button" data-tf="comp" data-action-btn="true">Full Comp</button>',
      '    <button class="btn btn--ghost btn--sm" type="button" data-tf="ctiIn" data-action-btn="true">Trim In</button>',
      '  </div>',
      '  <button class="btn btn--ghost btn--full btn--sm" type="button" data-tf="ctiOut" data-action-btn="true">Trim Out at CTI</button>',
      '</article>'
    ].join("\n");

    var caBtns = panel.querySelectorAll(".comp-align-cell");
    for (var i = 0; i < caBtns.length; i++) {
      caBtns[i].addEventListener("click", function () {
        global.MilUI.runAction("tools.alignToComp", {
          x: parseFloat(this.getAttribute("data-x")),
          y: parseFloat(this.getAttribute("data-y"))
        });
      });
    }

    var apBtns = panel.querySelectorAll(".anchor-cell");
    for (var j = 0; j < apBtns.length; j++) {
      apBtns[j].addEventListener("click", function () {
        global.MilUI.runAction("layers.setAnchorPoint", {
          x: parseFloat(this.getAttribute("data-x")),
          y: parseFloat(this.getAttribute("data-y"))
        });
      });
    }

    var tfBtns = panel.querySelectorAll("[data-tf]");
    for (var k = 0; k < tfBtns.length; k++) {
      tfBtns[k].addEventListener("click", function () {
        global.MilUI.runAction("layers.trimOrFit", { action: this.getAttribute("data-tf") });
      });
    }

    global.MilUI.el("btn-align-split").addEventListener("click", function () {
      global.MilUI.runAction("time.splitLayers", { mode: "cti" });
    });
    global.MilUI.el("btn-align-markers").addEventListener("click", function () {
      global.MilUI.runAction("tools.alignToMarkers", {});
    });
  }

  global.MilUI.modules.align = { init: init };
}(window));
