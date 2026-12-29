/*
 * Mil-Extension — LAYERS Panel UI Module
 */
(function (global) {
  "use strict";

  function init(panel) {
    panel.innerHTML = [
      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Anchor Point Grid</h2>',
      '    <span class="card-meta">Keeps Position</span>',
      '  </div>',
      '  <div id="anchor-grid" class="anchor-grid" role="group" aria-label="9-point anchor grid">',
      '    <button class="anchor-cell" type="button" data-x="0" data-y="0" title="Top Left" data-action-btn="true"><span class="anchor-dot"></span></button>',
      '    <button class="anchor-cell" type="button" data-x="0.5" data-y="0" title="Top Center" data-action-btn="true"><span class="anchor-dot"></span></button>',
      '    <button class="anchor-cell" type="button" data-x="1" data-y="0" title="Top Right" data-action-btn="true"><span class="anchor-dot"></span></button>',
      '    <button class="anchor-cell" type="button" data-x="0" data-y="0.5" title="Middle Left" data-action-btn="true"><span class="anchor-dot"></span></button>',
      '    <button class="anchor-cell" type="button" data-x="0.5" data-y="0.5" title="Center" data-action-btn="true"><span class="anchor-dot"></span></button>',
      '    <button class="anchor-cell" type="button" data-x="1" data-y="0.5" title="Middle Right" data-action-btn="true"><span class="anchor-dot"></span></button>',
      '    <button class="anchor-cell" type="button" data-x="0" data-y="1" title="Bottom Left" data-action-btn="true"><span class="anchor-dot"></span></button>',
      '    <button class="anchor-cell" type="button" data-x="0.5" data-y="1" title="Bottom Center" data-action-btn="true"><span class="anchor-dot"></span></button>',
      '    <button class="anchor-cell" type="button" data-x="1" data-y="1" title="Bottom Right" data-action-btn="true"><span class="anchor-dot"></span></button>',
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Quick Create</h2>',
      '    <span class="card-meta">Matches selection</span>',
      '  </div>',
      '  <div class="field-grid">',
      '    <button class="btn btn--secondary btn--sm" type="button" data-create="null" data-action-btn="true">Null</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-create="adjustment" data-action-btn="true">Adjustment</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-create="camera" data-action-btn="true">Camera</button>',
      '    <div class="input-inline">',
      '      <input id="solid-color" class="input" type="text" value="#0A0A0A" maxlength="7" aria-label="Solid hex color">',
      '      <button class="btn btn--secondary btn--sm" type="button" data-create="solid" data-action-btn="true">Solid</button>',
      '    </div>',
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Smart Precompose</h2>',
      '  </div>',
      '  <div class="field-grid">',
      '    <div class="field">',
      '      <label class="field-label" for="pc-mode">Mode</label>',
      '      <select id="pc-mode" class="select">',
      '        <option value="group">Group Together</option>',
      '        <option value="individual">Each Layer Individually</option>',
      '      </select>',
      '    </div>',
      '    <div class="field">',
      '      <label class="field-label" for="pc-name">Base Name</label>',
      '      <input id="pc-name" class="input" type="text" placeholder="Optional">',
      '    </div>',
      '  </div>',
      '  <label class="check-row"><input id="pc-trim" type="checkbox" checked><span>Trim precomp duration to layer span</span></label>',
      '  <label class="check-row"><input id="pc-move" type="checkbox" checked><span>Move all attributes into new comp</span></label>',
      '  <button id="btn-precomp" class="btn btn--primary btn--full btn--sm" type="button" data-action-btn="true">Precompose</button>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Sequence & Stagger</h2>',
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
      '  <button id="btn-sequence" class="btn btn--secondary btn--full btn--sm" type="button" data-action-btn="true">Sequence Selected</button>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Trim & Fit</h2>',
      '  </div>',
      '  <div class="field-grid--3">',
      '    <button class="btn btn--secondary btn--sm" type="button" data-tf="workArea" data-action-btn="true">Work Area</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-tf="comp" data-action-btn="true">Full Comp</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-tf="ctiIn" data-action-btn="true">Trim In</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-tf="ctiOut" data-action-btn="true">Trim Out</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-tf="fitWidth" data-action-btn="true">Fit W</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-tf="fitHeight" data-action-btn="true">Fit H</button>',
      '  </div>',
      '  <button class="btn btn--ghost btn--full btn--sm" type="button" data-tf="fitFill" data-action-btn="true">Fill Frame (Cover)</button>',
      '</article>'
    ].join("\n");

    var el = global.MilUI.el;

    var anchorBtns = panel.querySelectorAll(".anchor-cell");
    for (var i = 0; i < anchorBtns.length; i++) {
      anchorBtns[i].addEventListener("click", function () {
        global.MilUI.runAction("layers.setAnchorPoint", {
          x: parseFloat(this.getAttribute("data-x")),
          y: parseFloat(this.getAttribute("data-y"))
        });
      });
    }

    var createBtns = panel.querySelectorAll("[data-create]");
    for (var j = 0; j < createBtns.length; j++) {
      createBtns[j].addEventListener("click", function () {
        global.MilUI.runAction("layers.quickCreate", {
          kind: this.getAttribute("data-create"),
          color: el("solid-color").value
        });
      });
    }

    el("btn-precomp").addEventListener("click", function () {
      global.MilUI.runAction("layers.smartPrecompose", {
        mode: el("pc-mode").value,
        name: el("pc-name").value,
        trim: el("pc-trim").checked,
        moveAllAttributes: el("pc-move").checked
      });
    });

    el("btn-sequence").addEventListener("click", function () {
      global.MilUI.runAction("layers.sequenceLayers", {
        gapFrames: parseFloat(el("seq-gap").value),
        order: el("seq-order").value
      });
    });

    var tfBtns = panel.querySelectorAll("[data-tf]");
    for (var k = 0; k < tfBtns.length; k++) {
      tfBtns[k].addEventListener("click", function () {
        global.MilUI.runAction("layers.trimOrFit", {
          action: this.getAttribute("data-tf")
        });
      });
    }
  }

  global.MilUI.modules.layers = { init: init };
}(window));
