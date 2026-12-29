/*
 * Mil-Extension — TYPE Panel UI Module
 */
(function (global) {
  "use strict";

  function init(panel) {
    panel.innerHTML = [
      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Split Text</h2>',
      '    <span class="card-meta">Keeps style</span>',
      '  </div>',
      '  <label class="check-row"><input id="type-hide-orig" type="checkbox" checked><span>Disable original text layer after split</span></label>',
      '  <div class="field-grid--3">',
      '    <button class="btn btn--secondary btn--sm" type="button" data-split="chars" data-action-btn="true">Chars</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-split="words" data-action-btn="true">Words</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-split="lines" data-action-btn="true">Lines</button>',
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Title Presets</h2>',
      '  </div>',
      '  <div class="field">',
      '    <label class="field-label" for="type-preset-text">Custom Text (Optional)</label>',
      '    <input id="type-preset-text" class="input" type="text" placeholder="Leave blank for default label">',
      '  </div>',
      '  <div class="btn-row">',
      '    <button class="btn btn--secondary btn--sm" type="button" data-title="scoreboard" data-action-btn="true">Scoreboard</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-title="lowerThird" data-action-btn="true">Lower-Third</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-title="minute" data-action-btn="true">Minute Tag</button>',
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Quick Text Animator</h2>',
      '    <span class="card-meta">Stretchable</span>',
      '  </div>',
      '  <div class="field">',
      '    <label class="field-label" for="type-anim-dur">In Duration (sec)</label>',
      '    <input id="type-anim-dur" class="input" type="number" step="0.1" min="0.05" value="0.6">',
      '  </div>',
      '  <div class="field-grid--3">',
      '    <button class="btn btn--primary btn--sm" type="button" data-anim="fadeRise" data-action-btn="true">Fade Rise</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-anim="trackIn" data-action-btn="true">Track In</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-anim="blurReveal" data-action-btn="true">Blur In</button>',
      '  </div>',
      '</article>',

      '<article class="card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Align & Justify</h2>',
      '  </div>',
      '  <div class="field-grid--3">',
      '    <button class="btn btn--secondary btn--sm" type="button" data-align="centerH" data-action-btn="true">Center X</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-align="centerV" data-action-btn="true">Center Y</button>',
      '    <button class="btn btn--secondary btn--sm" type="button" data-align="centerComp" data-action-btn="true">Center XY</button>',
      '    <button class="btn btn--ghost btn--sm" type="button" data-align="left" data-action-btn="true">Left</button>',
      '    <button class="btn btn--ghost btn--sm" type="button" data-align="center" data-action-btn="true">Center</button>',
      '    <button class="btn btn--ghost btn--sm" type="button" data-align="right" data-action-btn="true">Right</button>',
      '  </div>',
      '</article>'
    ].join("\n");

    var el = global.MilUI.el;

    var splitBtns = panel.querySelectorAll("[data-split]");
    for (var i = 0; i < splitBtns.length; i++) {
      splitBtns[i].addEventListener("click", function () {
        global.MilUI.runAction("type.splitTextLayer", {
          mode: this.getAttribute("data-split"),
          hideOriginal: el("type-hide-orig").checked
        });
      });
    }

    var titleBtns = panel.querySelectorAll("[data-title]");
    for (var j = 0; j < titleBtns.length; j++) {
      titleBtns[j].addEventListener("click", function () {
        global.MilUI.runAction("type.createTitlePreset", {
          kind: this.getAttribute("data-title"),
          text: el("type-preset-text").value
        });
      });
    }

    var animBtns = panel.querySelectorAll("[data-anim]");
    for (var k = 0; k < animBtns.length; k++) {
      animBtns[k].addEventListener("click", function () {
        global.MilUI.runAction("type.addTextAnimator", {
          kind: this.getAttribute("data-anim"),
          duration: parseFloat(el("type-anim-dur").value)
        });
      });
    }

    var alignBtns = panel.querySelectorAll("[data-align]");
    for (var m = 0; m < alignBtns.length; m++) {
      alignBtns[m].addEventListener("click", function () {
        global.MilUI.runAction("type.alignAndJustify", {
          action: this.getAttribute("data-align")
        });
      });
    }
  }

  global.MilUI.modules.type = { init: init };
}(window));
