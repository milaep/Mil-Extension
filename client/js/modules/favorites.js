/*
 * Mil-Extension — FAVORITES Quick-Action Deck UI Module
 * Compact customizable buttons for most-used tools, .ffx presets, and graph curves.
 */
(function (global) {
  "use strict";

  var deckItems = [];
  var savedPresets = [];
  var renderFn = null;

  var CATALOG = [
    // TIME
    { id: "time_stretch_layer", kind: "action", tag: "TIME", label: "Stretch Clip", route: "time.stretchKeyframes", payload: { mode: "layer", scope: "selected", timingMode: "group", snapToFrames: false } },
    { id: "time_stretch_work", kind: "action", tag: "TIME", label: "Stretch Work", route: "time.stretchKeyframes", payload: { mode: "workArea", scope: "selected", timingMode: "group", snapToFrames: false } },
    { id: "time_stretch_comp", kind: "action", tag: "TIME", label: "Stretch Comp", route: "time.stretchKeyframes", payload: { mode: "comp", scope: "selected", timingMode: "group", snapToFrames: false } },
    { id: "time_stretch_200", kind: "action", tag: "TIME", label: "Stretch 200%", route: "time.stretchKeyframes", payload: { mode: "scale", percent: 200, anchor: "start", scope: "selected", timingMode: "group" } },
    { id: "time_stretch_50", kind: "action", tag: "TIME", label: "Stretch 50%", route: "time.stretchKeyframes", payload: { mode: "scale", percent: 50, anchor: "start", scope: "selected", timingMode: "group" } },
    { id: "time_remap", kind: "action", tag: "TIME", label: "Time Remap", route: "time.enableTimeRemap", payload: {} },
    { id: "time_freeze_hold", kind: "action", tag: "TIME", label: "Freeze Hold", route: "time.freezeFrameAtCTI", payload: { mode: "hold" } },
    { id: "time_freeze_split", kind: "action", tag: "TIME", label: "Freeze Split", route: "time.freezeFrameAtCTI", payload: { mode: "split" } },
    { id: "time_split_cti", kind: "action", tag: "TIME", label: "Split at CTI", route: "time.splitLayers", payload: { mode: "cti" } },
    { id: "time_ease_smooth", kind: "action", tag: "EASE", label: "Ease Smooth", route: "time.applyEasingPreset", payload: { preset: "smooth" } },
    { id: "time_ease_snap", kind: "action", tag: "EASE", label: "Snap Out", route: "time.applyEasingPreset", payload: { preset: "snapOut" } },
    { id: "time_ease_whip", kind: "action", tag: "EASE", label: "Whip In", route: "time.applyEasingPreset", payload: { preset: "whipIn" } },
    { id: "time_ease_linear", kind: "action", tag: "EASE", label: "Linear", route: "time.applyEasingPreset", payload: { preset: "linear" } },
    { id: "time_ease_hold", kind: "action", tag: "EASE", label: "Hold", route: "time.applyEasingPreset", payload: { preset: "hold" } },
    // LAYERS
    { id: "layers_create_null", kind: "action", tag: "LAYER", label: "Null", route: "layers.quickCreate", payload: { kind: "null" } },
    { id: "layers_create_adj", kind: "action", tag: "LAYER", label: "Adjustment", route: "layers.quickCreate", payload: { kind: "adjustment" } },
    { id: "layers_create_solid", kind: "action", tag: "LAYER", label: "Solid Black", route: "layers.quickCreate", payload: { kind: "solid", color: "#0A0A0A" } },
    { id: "layers_create_cam", kind: "action", tag: "LAYER", label: "Camera", route: "layers.quickCreate", payload: { kind: "camera" } },
    { id: "layers_precomp_grp", kind: "action", tag: "LAYER", label: "Precomp", route: "layers.smartPrecompose", payload: { mode: "group", trim: true, moveAllAttributes: true } },
    { id: "layers_precomp_ind", kind: "action", tag: "LAYER", label: "Precomp Each", route: "layers.smartPrecompose", payload: { mode: "individual", trim: true, moveAllAttributes: true } },
    { id: "layers_unprecomp", kind: "action", tag: "LAYER", label: "Un-Precomp", route: "layers.unPrecompose", payload: {} },
    { id: "layers_seq_0", kind: "action", tag: "LAYER", label: "Sequence 0f", route: "layers.sequenceLayers", payload: { gapFrames: 0, order: "selection" } },
    { id: "layers_anchor_c", kind: "action", tag: "LAYER", label: "Anchor Ctr", route: "layers.setAnchorPoint", payload: { x: 0.5, y: 0.5 } },
    { id: "layers_trim_work", kind: "action", tag: "TRIM", label: "Work Area", route: "layers.trimOrFit", payload: { action: "workArea" } },
    { id: "layers_trim_comp", kind: "action", tag: "TRIM", label: "Full Comp", route: "layers.trimOrFit", payload: { action: "comp" } },
    { id: "layers_trim_in", kind: "action", tag: "TRIM", label: "Trim In", route: "layers.trimOrFit", payload: { action: "ctiIn" } },
    { id: "layers_trim_out", kind: "action", tag: "TRIM", label: "Trim Out", route: "layers.trimOrFit", payload: { action: "ctiOut" } },
    { id: "layers_fit_w", kind: "action", tag: "FIT", label: "Fit Width", route: "layers.trimOrFit", payload: { action: "fitWidth" } },
    { id: "layers_fit_h", kind: "action", tag: "FIT", label: "Fit Height", route: "layers.trimOrFit", payload: { action: "fitHeight" } },
    { id: "layers_fit_fill", kind: "action", tag: "FIT", label: "Fill Frame", route: "layers.trimOrFit", payload: { action: "fitFill" } },
    // TYPE
    { id: "type_split_words", kind: "action", tag: "TYPE", label: "Split Words", route: "type.splitTextLayer", payload: { mode: "words", hideOriginal: true } },
    { id: "type_split_chars", kind: "action", tag: "TYPE", label: "Split Chars", route: "type.splitTextLayer", payload: { mode: "chars", hideOriginal: true } },
    { id: "type_split_lines", kind: "action", tag: "TYPE", label: "Split Lines", route: "type.splitTextLayer", payload: { mode: "lines", hideOriginal: true } },
    { id: "type_title_score", kind: "action", tag: "TYPE", label: "Scoreboard", route: "type.createTitlePreset", payload: { kind: "scoreboard" } },
    { id: "type_title_lt", kind: "action", tag: "TYPE", label: "Lower-Third", route: "type.createTitlePreset", payload: { kind: "lowerThird" } },
    { id: "type_title_min", kind: "action", tag: "TYPE", label: "Minute Tag", route: "type.createTitlePreset", payload: { kind: "minute" } },
    { id: "type_anim_fade", kind: "action", tag: "TYPE", label: "Fade Rise", route: "type.addTextAnimator", payload: { kind: "fadeRise", duration: 0.6 } },
    { id: "type_align_xy", kind: "action", tag: "TYPE", label: "Center XY", route: "type.alignAndJustify", payload: { action: "centerComp" } },
    // FX
    { id: "fx_loop", kind: "action", tag: "FX", label: "Loop Cycle", route: "fx.applyExpression", payload: { kind: "loopCycle" } },
    { id: "fx_pingpong", kind: "action", tag: "FX", label: "PingPong", route: "fx.applyExpression", payload: { kind: "loopPingpong" } },
    { id: "fx_bounce", kind: "action", tag: "FX", label: "Bounce", route: "fx.applyExpression", payload: { kind: "bounce" } },
    { id: "fx_spin", kind: "action", tag: "FX", label: "Steady Spin", route: "fx.applyExpression", payload: { kind: "steadySpin", degPerSec: 90 } },
    { id: "fx_wiggle", kind: "action", tag: "FX", label: "Wiggle", route: "fx.applyExpression", payload: { kind: "wiggle", freq: 3, amp: 20 } },
    { id: "fx_reset_all", kind: "action", tag: "FX", label: "Reset Xform", route: "fx.resetTransforms", payload: { target: "all", removeKeys: false } },
    { id: "fx_org_bins", kind: "action", tag: "FX", label: "Organize Bins", route: "fx.organizeBins", payload: {} },
    { id: "fx_purge_unused", kind: "action", tag: "FX", label: "Delete Unused", route: "fx.purgeUnusedConfirmed", payload: {} },
    { id: "tools_cc_repetile", kind: "action", tag: "LAYER", label: "CC Repetile", route: "tools.applyCCRepetile", payload: {} },
    { id: "tools_align_start", kind: "action", tag: "TIME", label: "Align Start", route: "tools.alignStartEndWorkArea", payload: { edge: "start" } },
    { id: "tools_align_end", kind: "action", tag: "TIME", label: "Align End", route: "tools.alignStartEndWorkArea", payload: { edge: "end" } },
    { id: "tools_align_markers", kind: "action", tag: "ALIGN", label: "To Markers", route: "tools.alignToMarkers", payload: {} },
    { id: "tools_copy_all_fx", kind: "action", tag: "FX", label: "Copy All FX", route: "tools.copyEffects", payload: { mode: "all" } },
    { id: "tools_copy_sel_fx", kind: "action", tag: "FX", label: "Copy Sel FX", route: "tools.copyEffects", payload: { mode: "selected" } },
    { id: "tools_paste_fx", kind: "action", tag: "FX", label: "Paste FX", route: "tools.pasteEffects", payload: {} },
    { id: "tools_purge_cache", kind: "action", tag: "SYS", label: "Purge Cache", route: "tools.purgeCache", payload: {} },
    { id: "tools_render_frame", kind: "action", tag: "PROJ", label: "Render Frame", route: "tools.renderCurrentFrame", payload: {} },
    { id: "tools_scene_detect", kind: "action", tag: "PROJ", label: "Scene Detect", route: "tools.sceneEditDetection", payload: {} },
    { id: "tools_comp_settings", kind: "action", tag: "COMP", label: "Comp Settings", route: "tools.openCompSettings", payload: {} },
    { id: "tools_dup_layers", kind: "action", tag: "LAYER", label: "Duplicate", route: "tools.duplicateSelectedLayers", payload: {} }
  ];

  function getCategoryGroup(tag) {
    var t = String(tag || "").toUpperCase();
    if (t === "TIME" || t === "TRIM" || t === "EASE" || t === "MARK") {
      return "time";
    }
    if (t === "LAYER" || t === "FIT" || t === "ALIGN" || t === "ANCHOR" || t === "TYPE" || t === "PROJ" || t === "COMP") {
      return "layer";
    }
    if (t === "FX" || t === "FFX" || t === "FFX+" || t === "EXPR" || t === "CURVE" || t === "IN" || t === "OUT" || t === "PRESET" || t === "GRAPH") {
      return "fx";
    }
    return "sys";
  }

  function formatCategoryLabel(tag) {
    var raw = String(tag || "").trim();
    var upper = raw.toUpperCase();
    var acronyms = { FX: "FX", FFX: "FFX", "FFX+": "FFX+", BPM: "BPM", CTI: "CTI" };
    if (acronyms[upper]) { return acronyms[upper]; }
    if (!raw) { return "Tool"; }
    return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  }

  function hasId(id) {
    for (var i = 0; i < deckItems.length; i++) {
      if (deckItems[i].id === id) { return true; }
    }
    return false;
  }

  function addItem(item) {
    return global.MilUI.runAction("favorites.addItem", { item: item }, { skipRefresh: true }).then(function (res) {
      if (res && res.data && res.data.items) {
        deckItems = res.data.items;
        if (renderFn) { renderFn(); }
      }
      return res;
    });
  }

  function removeItem(id) {
    return global.MilUI.runAction("favorites.removeItem", { id: id }, { skipRefresh: true }).then(function (res) {
      if (res && res.data && res.data.items) {
        deckItems = res.data.items;
        if (renderFn) { renderFn(); }
      }
      return res;
    });
  }

  function findIndexById(id) {
    for (var i = 0; i < deckItems.length; i++) {
      if (deckItems[i].id === id) { return i; }
    }
    return -1;
  }

  function persistOrder() {
    if (!global.MilBridge.hasCEP) { return Promise.resolve(null); }
    var order = [];
    for (var i = 0; i < deckItems.length; i++) {
      order.push(deckItems[i].id);
    }
    return global.MilBridge.invoke("favorites.reorderItems", { order: order })
      .then(function (res) {
        if (res && res.data && res.data.items) {
          deckItems = res.data.items;
        }
        global.MilUI.showStatus("Reordered Favorites.", "muted");
        return res;
      })
      .catch(function (err) {
        // If host scripts haven't been reloaded yet since adding reorderItems, reload once and retry
        if (err && err.code === "API_ERROR" && global.MilBridge.reloadHost) {
          return global.MilBridge.reloadHost().then(function () {
            return global.MilBridge.invoke("favorites.reorderItems", { order: order }).then(function (res2) {
              if (res2 && res2.data && res2.data.items) {
                deckItems = res2.data.items;
              }
              global.MilUI.showStatus("Reordered Favorites.", "muted");
              return res2;
            });
          }).catch(function () { return null; });
        }
        return null;
      });
  }

  function moveItem(id, dir) {
    return global.MilUI.runAction("favorites.moveItem", { id: id, dir: dir }, { skipRefresh: true }).then(function (res) {
      if (res && res.data && res.data.items) {
        deckItems = res.data.items;
        if (renderFn) { renderFn(); }
      }
      return res;
    });
  }

  function runFavorite(item) {
    if (item.kind === "preset") {
      return global.MilUI.runAction("presets.applyPreset", {
        path: item.path,
        autoStretch: !!item.autoStretch,
        stretchMode: "layer"
      });
    }
    if (item.kind === "graph") {
      return global.MilUI.runAction("graph.applyCurve", {
        values: item.values,
        direction: item.direction || "both"
      });
    }
    if (item.kind === "action" && item.route === "fx.purgeUnusedConfirmed") {
      return global.MilBridge.invoke("fx.countUnusedFootage", {})
        .then(function (res) {
          var count = res.data ? res.data.count : 0;
          if (count === 0) {
            global.MilUI.showStatus("No unused footage items found.", "muted");
            return null;
          }
          return global.MilUI.confirmDialog({
            title: "Delete Unused Footage",
            body: "Permanently remove " + count + " unused footage item(s) from the Project panel? (Undoable with Ctrl+Z.)",
            confirmLabel: "Delete " + count,
            danger: true
          }).then(function (ok) {
            if (ok) {
              return global.MilUI.runAction("fx.purgeUnusedFootage", {});
            }
            return null;
          });
        })
        .catch(function (err) {
          global.MilUI.showStatus((err && err.message) ? err.message : "Failed to inspect project.", "error");
          return null;
        });
    }
    if (item.kind === "action" && item.route) {
      return global.MilUI.runAction(item.route, item.payload || {});
    }
    return Promise.resolve(null);
  }

  function init(panel) {
    panel.innerHTML = [
      '<article id="fav-card" class="card fav-card">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Favorites</h2>',
      '    <span id="fav-count" class="card-meta">0 pinned</span>',
      '  </div>',
      '  <div id="fav-grid" class="fav-grid"></div>',
      '  <p class="note fav-note">Drag buttons to reorder. Right-click to move or remove, or right-click tools in other tabs to pin them here.</p>',
      '  <div class="btn-row fav-actions">',
      '    <button id="btn-fav-toggle-add" class="btn btn--primary btn--sm" type="button">+ Add Tool</button>',
      '    <button id="btn-fav-add-ffx" class="btn btn--secondary btn--sm" type="button" data-action-btn="true">+ Add .ffx</button>',
      '    <button id="btn-fav-reset" class="btn btn--secondary btn--sm" type="button">Defaults</button>',
      '  </div>',
      '  <div id="fav-resize-handle" class="card-resize-handle" role="separator" aria-orientation="horizontal" title="Drag to resize · Double-click to reset"></div>',
      '</article>',

      '<article id="fav-catalog-card" class="card is-hidden">',
      '  <div class="card-header">',
      '    <h2 class="card-title">Add Tool or Preset</h2>',
      '    <button id="btn-fav-close-add" class="btn btn--secondary btn--sm" type="button">Done</button>',
      '  </div>',
      '  <input id="fav-catalog-search" class="input" type="text" placeholder="Search tools or presets...">',
      '  <div id="fav-catalog-grid" class="fav-catalog-grid"></div>',
      '</article>'
    ].join("\n");

    var el = global.MilUI.el;
    var suppressClickUntil = 0;
    var dragState = null;

    function getSlotRect(grid, tile) {
      var gr = grid.getBoundingClientRect();
      var left = gr.left + tile.offsetLeft - grid.scrollLeft;
      var top = gr.top + tile.offsetTop - grid.scrollTop;
      return {
        left: left,
        top: top,
        right: left + tile.offsetWidth,
        bottom: top + tile.offsetHeight,
        width: tile.offsetWidth,
        height: tile.offsetHeight
      };
    }

    function clearFlipStyles(tile) {
      tile.style.transition = "none";
      tile.style.transform = "";
      void tile.offsetWidth;
      tile.style.transition = "";
      tile.classList.remove("is-flip-animating");
    }

    function moveTileWithFlip(grid, dragBtn, targetIdx, animateDragged) {
      var tiles = Array.prototype.slice.call(grid.querySelectorAll(".fav-btn"));
      var fromIdx = tiles.indexOf(dragBtn);
      if (fromIdx === -1 || targetIdx < 0 || targetIdx >= tiles.length || fromIdx === targetIdx) {
        return false;
      }

      // 1. FIRST: snapshot visual rect of every tile (handles mid-flight interruptions smoothly)
      var firstRects = [];
      for (var i = 0; i < tiles.length; i++) {
        firstRects.push(tiles[i].getBoundingClientRect());
      }

      // 2. LAST: clear active transforms so layout rects reflect true grid slots, then reorder DOM + state
      for (var c = 0; c < tiles.length; c++) {
        tiles[c].style.transition = "none";
        tiles[c].style.transform = "";
      }

      var targetBtn = tiles[targetIdx];
      if (targetIdx < fromIdx) {
        grid.insertBefore(dragBtn, targetBtn);
      } else {
        grid.insertBefore(dragBtn, targetBtn.nextSibling);
      }

      var moved = deckItems.splice(fromIdx, 1)[0];
      deckItems.splice(targetIdx, 0, moved);

      // 3. INVERT: offset each shifted tile back to its visual starting coordinates
      var animated = [];
      for (var k = 0; k < tiles.length; k++) {
        var tile = tiles[k];
        if (!animateDragged && tile === dragBtn) { continue; }
        var first = firstRects[k];
        var last = tile.getBoundingClientRect();
        var dx = first.left - last.left;
        var dy = first.top - last.top;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          tile.classList.add("is-flip-animating");
          tile.style.transform = "translate3d(" + dx + "px, " + dy + "px, 0)";
          animated.push(tile);
        } else {
          clearFlipStyles(tile);
        }
      }

      if (!animated.length) { return true; }

      // 4. PLAY: single reflow then glide all displaced tiles smoothly to their new slots
      void grid.offsetWidth;
      for (var m = 0; m < animated.length; m++) {
        (function (t) {
          t.style.transition = "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)";
          t.style.transform = "translate3d(0, 0, 0)";
          if (t._flipTimer) { clearTimeout(t._flipTimer); }
          t._flipTimer = setTimeout(function () {
            t._flipTimer = null;
            clearFlipStyles(t);
          }, 260);
        }(animated[m]));
      }
      return true;
    }

    function findTargetIndexAtPoint(grid, dragBtn, clientX, clientY) {
      var tiles = Array.prototype.slice.call(grid.querySelectorAll(".fav-btn"));
      var bestIdx = -1;
      var bestDist = Infinity;

      for (var i = 0; i < tiles.length; i++) {
        var tile = tiles[i];
        var r = getSlotRect(grid, tile);
        if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
          return tile === dragBtn ? -1 : i;
        }
        if (tile !== dragBtn) {
          var cx = (r.left + r.right) * 0.5;
          var cy = (r.top + r.bottom) * 0.5;
          var d = Math.hypot(clientX - cx, clientY - cy);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
      }

      // If pointer is inside the grid gap or near an edge, snap to nearest tile slot
      var gr = grid.getBoundingClientRect();
      var pad = 28;
      if (clientX >= gr.left - pad && clientX <= gr.right + pad && clientY >= gr.top - pad && clientY <= gr.bottom + pad) {
        var dragRect = getSlotRect(grid, dragBtn);
        var dragCx = (dragRect.left + dragRect.right) * 0.5;
        var dragCy = (dragRect.top + dragRect.bottom) * 0.5;
        var dragDist = Math.hypot(clientX - dragCx, clientY - dragCy);
        if (bestIdx !== -1 && bestDist + 8 < dragDist) {
          return bestIdx;
        }
      }
      return -1;
    }

    function startDrag(st, ev) {
      st.active = true;
      global.MilUI.closeContextMenu();
      var grid = st.grid;
      var btn = st.btn;
      var rect = btn.getBoundingClientRect();
      st.originLeft = rect.left;
      st.originTop = rect.top;

      var ghost = btn.cloneNode(true);
      ghost.className = "fav-btn fav-drag-ghost";
      ghost.removeAttribute("data-action-btn");
      ghost.style.left = rect.left + "px";
      ghost.style.top = rect.top + "px";
      ghost.style.width = rect.width + "px";
      ghost.style.height = rect.height + "px";
      var dx = ev.clientX - st.startX;
      var dy = ev.clientY - st.startY;
      ghost.style.transform = "translate3d(" + dx + "px, " + dy + "px, 0) scale(1.04)";
      document.body.appendChild(ghost);
      st.ghost = ghost;

      btn.classList.add("is-drag-source");
      document.body.classList.add("is-dragging-fav");

      // Prevent grid collapse/jump while dragging
      st.grid = grid;
    }

    function finishDrag(cancel) {
      if (!dragState) { return; }
      var st = dragState;
      dragState = null;
      document.body.classList.remove("is-dragging-fav");

      if (!st.active) { return; }
      suppressClickUntil = Date.now() + 260;

      var grid = st.grid;
      var btn = st.btn;
      var ghost = st.ghost;

      if (cancel && st.startIdx !== -1) {
        moveTileWithFlip(grid, btn, st.startIdx, false);
      }

      var finalIdx = Array.prototype.slice.call(grid.querySelectorAll(".fav-btn")).indexOf(btn);
      var changed = !cancel && finalIdx !== -1 && finalIdx !== st.startIdx;

      if (ghost) {
        var slot = getSlotRect(grid, btn);
        var settleX = slot.left - st.originLeft;
        var settleY = slot.top - st.originTop;
        ghost.classList.add("is-settling");
        ghost.style.transform = "translate3d(" + settleX + "px, " + settleY + "px, 0) scale(1)";
        setTimeout(function () {
          if (ghost.parentNode) { ghost.parentNode.removeChild(ghost); }
          btn.classList.remove("is-drag-source");
        }, 195);
      } else {
        btn.classList.remove("is-drag-source");
      }

      if (changed) {
        persistOrder();
      }
    }

    window.addEventListener("mousemove", function (ev) {
      if (!dragState) { return; }
      var dx = ev.clientX - dragState.startX;
      var dy = ev.clientY - dragState.startY;
      if (!dragState.active) {
        if (Math.hypot(dx, dy) < 6) { return; }
        startDrag(dragState, ev);
      }
      if (dragState.ghost) {
        dragState.ghost.style.transform = "translate3d(" + dx + "px, " + dy + "px, 0) scale(1.04)";
      }

      // Gentle auto-scroll when dragging near top/bottom edges of the Favorites grid
      var gr = dragState.grid.getBoundingClientRect();
      if (ev.clientY < gr.top + 22) {
        dragState.grid.scrollTop -= 8;
      } else if (ev.clientY > gr.bottom - 22) {
        dragState.grid.scrollTop += 8;
      }

      var targetIdx = findTargetIndexAtPoint(dragState.grid, dragState.btn, ev.clientX, ev.clientY);
      if (targetIdx !== -1) {
        moveTileWithFlip(dragState.grid, dragState.btn, targetIdx, false);
      }
    });

    window.addEventListener("mouseup", function () {
      if (dragState) { finishDrag(false); }
    });
    window.addEventListener("blur", function () {
      if (dragState) { finishDrag(false); }
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && dragState) {
        finishDrag(true);
      }
    });

    function renderGrid() {
      var grid = el("fav-grid");
      el("fav-count").textContent = deckItems.length + " pinned";
      grid.innerHTML = "";

      if (!deckItems.length) {
        var empty = document.createElement("div");
        empty.className = "empty-state";
        empty.style.gridColumn = "1 / -1";
        empty.textContent = "No favorites pinned yet. Click + Add Tool, or right-click any preset/curve.";
        grid.appendChild(empty);
        return;
      }

      for (var i = 0; i < deckItems.length; i++) {
        (function (item) {
          var tagText = formatCategoryLabel(item.tag || item.kind);
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "fav-btn";
          btn.setAttribute("data-action-btn", "true");
          btn.setAttribute("data-fav-id", item.id);
          btn.setAttribute("data-cat", getCategoryGroup(item.tag || item.kind));
          btn.title = item.kind === "preset"
            ? (item.label + (item.autoStretch ? " (auto-stretch)" : "") + "\n" + item.path)
            : (tagText + " · " + item.label);

          var tagRow = document.createElement("span");
          tagRow.className = "fav-tag-row";

          var dot = document.createElement("span");
          dot.className = "fav-dot";
          dot.setAttribute("aria-hidden", "true");

          var tag = document.createElement("span");
          tag.className = "fav-tag";
          tag.textContent = tagText;

          tagRow.appendChild(dot);
          tagRow.appendChild(tag);

          var name = document.createElement("span");
          name.className = "fav-label";
          name.textContent = item.label;

          btn.appendChild(tagRow);
          btn.appendChild(name);

          btn.addEventListener("mousedown", function (ev) {
            if (ev.button !== 0 || btn.disabled || deckItems.length < 2) { return; }
            var startIdx = Array.prototype.slice.call(grid.querySelectorAll(".fav-btn")).indexOf(btn);
            dragState = {
              grid: grid,
              btn: btn,
              item: item,
              startIdx: startIdx,
              startX: ev.clientX,
              startY: ev.clientY,
              originLeft: 0,
              originTop: 0,
              active: false,
              ghost: null
            };
          });

          btn.addEventListener("click", function () {
            if (Date.now() < suppressClickUntil) { return; }
            runFavorite(item);
          });

          btn.addEventListener("contextmenu", function (ev) {
            ev.preventDefault();
            var curIdx = findIndexById(item.id);
            var menu = [];
            if (curIdx > 0) {
              menu.push({
                label: "Move to Top",
                onClick: function () {
                  if (moveTileWithFlip(grid, btn, 0, true)) {
                    persistOrder();
                  }
                }
              });
              menu.push({
                label: "Move Earlier",
                onClick: function () {
                  if (moveTileWithFlip(grid, btn, curIdx - 1, true)) {
                    persistOrder();
                  }
                }
              });
            }
            if (curIdx !== -1 && curIdx < deckItems.length - 1) {
              menu.push({
                label: "Move Later",
                onClick: function () {
                  if (moveTileWithFlip(grid, btn, curIdx + 1, true)) {
                    persistOrder();
                  }
                }
              });
            }
            menu.push({ label: "Remove from Favorites", danger: true, onClick: function () { removeItem(item.id); } });
            global.MilUI.showContextMenu(ev.clientX, ev.clientY, menu);
          });

          grid.appendChild(btn);
        }(deckItems[i]));
      }
    }

    function renderCatalog() {
      var box = el("fav-catalog-grid");
      var q = String(el("fav-catalog-search").value || "").toLowerCase();
      box.innerHTML = "";

      for (var i = 0; i < CATALOG.length; i++) {
        (function (tool) {
          if (q && tool.label.toLowerCase().indexOf(q) === -1 && tool.tag.toLowerCase().indexOf(q) === -1) {
            return;
          }
          var pinned = hasId(tool.id);
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "fav-cat-btn" + (pinned ? " is-pinned" : "");
          btn.setAttribute("data-cat", getCategoryGroup(tool.tag));
          var dot = document.createElement("span");
          dot.className = "fav-dot";
          dot.setAttribute("aria-hidden", "true");
          var lbl = document.createElement("span");
          lbl.className = "fav-cat-label";
          lbl.textContent = (pinned ? "✓ " : "+ ") + tool.label;
          btn.appendChild(dot);
          btn.appendChild(lbl);
          btn.title = tool.tag + " · " + tool.label + " (" + (pinned ? "Click to remove" : "Click to pin") + ")";
          btn.addEventListener("click", function () {
            if (hasId(tool.id)) {
              removeItem(tool.id);
            } else {
              addItem(tool);
            }
          });
          box.appendChild(btn);
        }(CATALOG[i]));
      }

      // Include imported .ffx presets from the Presets tab too
      for (var p = 0; p < savedPresets.length; p++) {
        (function (preset) {
          if (q && preset.name.toLowerCase().indexOf(q) === -1 && "ffx preset".indexOf(q) === -1) {
            return;
          }
          var favId = "preset_" + preset.path.toLowerCase().replace(/[^a-z0-9]+/g, "_");
          var pinned = hasId(favId);
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "fav-cat-btn" + (pinned ? " is-pinned" : "");
          btn.setAttribute("data-cat", "fx");
          var dot = document.createElement("span");
          dot.className = "fav-dot";
          dot.setAttribute("aria-hidden", "true");
          var lbl = document.createElement("span");
          lbl.className = "fav-cat-label";
          lbl.textContent = (pinned ? "✓ " : "+ ") + preset.name;
          btn.appendChild(dot);
          btn.appendChild(lbl);
          btn.title = "FFX Preset · " + preset.name + " (" + (pinned ? "Click to remove" : "Click to pin, auto-stretch off") + ")";
          btn.addEventListener("click", function () {
            if (hasId(favId)) {
              removeItem(favId);
            } else {
              addItem({
                id: favId,
                kind: "preset",
                tag: "FFX",
                label: preset.name,
                path: preset.path,
                autoStretch: false
              });
            }
          });
          box.appendChild(btn);
        }(savedPresets[p]));
      }
    }

    function loadSavedPresets() {
      if (!global.MilBridge.hasCEP) { return; }
      global.MilBridge.invoke("presets.listAll", {})
        .then(function (res) {
          savedPresets = (res.data && res.data.presets) ? res.data.presets : [];
          if (!el("fav-catalog-card").classList.contains("is-hidden")) {
            renderCatalog();
          }
        })
        .catch(function () {});
    }

    renderFn = function () {
      renderGrid();
      renderCatalog();
    };

    el("btn-fav-toggle-add").addEventListener("click", function () {
      el("fav-catalog-card").classList.toggle("is-hidden");
      if (!el("fav-catalog-card").classList.contains("is-hidden")) {
        loadSavedPresets();
        renderCatalog();
        el("fav-catalog-search").focus();
      }
    });
    el("btn-fav-add-ffx").addEventListener("click", function () {
      global.MilUI.runAction("presets.addPresetFile", {}, { skipRefresh: true }).then(function (res) {
        if (!res || !global.MilBridge.hasCEP) { return; }
        global.MilBridge.invoke("presets.listAll", {}).then(function (listRes) {
          var list = (listRes.data && listRes.data.presets) ? listRes.data.presets : [];
          savedPresets = list;
          if (res.data && res.data.added > 0) {
            var addedCount = res.data.added;
            var start = Math.max(0, list.length - addedCount);
            var chain = Promise.resolve();
            for (var idx = start; idx < list.length; idx++) {
              (function (pr) {
                chain = chain.then(function () {
                  return addItem({
                    id: "preset_" + pr.path.toLowerCase().replace(/[^a-z0-9]+/g, "_"),
                    kind: "preset",
                    tag: "FFX",
                    label: pr.name,
                    path: pr.path,
                    autoStretch: false
                  });
                });
              }(list[idx]));
            }
          }
          renderCatalog();
        });
      });
    });
    el("btn-fav-close-add").addEventListener("click", function () {
      el("fav-catalog-card").classList.add("is-hidden");
    });
    el("fav-catalog-search").addEventListener("input", renderCatalog);

    el("btn-fav-reset").addEventListener("click", function () {
      global.MilUI.confirmDialog({
        title: "Reset Favorites",
        body: "Replace your current Favorites buttons with the default starter deck?",
        confirmLabel: "Reset"
      }).then(function (ok) {
        if (!ok) { return; }
        global.MilUI.runAction("favorites.resetDeck", {}, { skipRefresh: true }).then(function (res) {
          if (res && res.data && res.data.items) {
            deckItems = res.data.items;
            renderFn();
          }
        });
      });
    });

    if (global.MilBridge.hasCEP) {
      global.MilBridge.invoke("favorites.getDeck", {})
        .then(function (res) {
          deckItems = (res.data && res.data.items) ? res.data.items : [];
          renderFn();
        })
        .catch(function () {
          renderFn();
        });
    } else {
      renderFn();
    }

    // Persistable vertical drag-resize on the Favorites card
    var favCard = el("fav-card");
    var resizeHandle = el("fav-resize-handle");
    var HEIGHT_KEY = "milExt.favCardHeight";
    try {
      var savedH = parseFloat(window.localStorage.getItem(HEIGHT_KEY));
      if (!isNaN(savedH) && savedH >= 150) {
        favCard.style.height = savedH + "px";
      }
    } catch (e) {}

    var resizing = false;
    var startY = 0;
    var startH = 0;

    resizeHandle.addEventListener("mousedown", function (ev) {
      ev.preventDefault();
      resizing = true;
      startY = ev.clientY;
      startH = favCard.getBoundingClientRect().height;
      document.body.style.userSelect = "none";
      document.body.style.cursor = "ns-resize";
    });
    window.addEventListener("mousemove", function (ev) {
      if (!resizing) { return; }
      var nextH = Math.max(150, Math.min(1200, Math.round(startH + (ev.clientY - startY))));
      favCard.style.height = nextH + "px";
    });
    window.addEventListener("mouseup", function () {
      if (!resizing) { return; }
      resizing = false;
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      try {
        window.localStorage.setItem(HEIGHT_KEY, String(Math.round(favCard.getBoundingClientRect().height)));
      } catch (e) {}
    });
    resizeHandle.addEventListener("dblclick", function () {
      favCard.style.height = "";
      try { window.localStorage.removeItem(HEIGHT_KEY); } catch (e) {}
    });

    wireGlobalContextMenu();
  }

  function slug(str) {
    return String(str || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  }

  function resolveButtonFavorite(btn) {
    if (!btn || btn.closest("#panel-fav")) { return null; }
    var el = global.MilUI.el;
    var id = btn.id || "";

    // GRAPH tab
    if (id === "btn-graph-apply") {
      var rawVals = el("graph-values") ? el("graph-values").value : "";
      var parts = rawVals.split(/[,\s]+/).filter(function (s) { return s.length > 0; });
      if (parts.length !== 4) { return null; }
      var vals = [];
      for (var vi = 0; vi < 4; vi++) {
        var n = parseFloat(parts[vi]);
        if (isNaN(n) || !isFinite(n)) { return null; }
        vals.push(Math.round(n * 100) / 100);
      }
      var dirBtn = document.querySelector(".graph-dir-btn.is-active");
      var dir = dirBtn ? dirBtn.getAttribute("data-dir") : "both";
      return {
        id: "graph_cur_" + slug(vals.join("_") + "_" + dir),
        kind: "graph",
        tag: dir === "out" ? "OUT" : dir === "in" ? "IN" : "CURVE",
        label: vals.map(function (x) { return x.toFixed(2); }).join(","),
        values: vals,
        direction: dir
      };
    }

    // TIME tab
    if (id === "btn-ks-apply") {
      var mode = el("ks-mode").value;
      var anchorSegEl = document.querySelector("#ks-anchor-seg .seg-btn.is-active");
      var anchor = anchorSegEl ? anchorSegEl.getAttribute("data-value") : "start";
      var dur = parseFloat(el("ks-duration").value);
      var unit = el("ks-unit").value;
      var pct = parseFloat(el("ks-percent").value);
      var lbl = mode === "layer" ? "Stretch Clip"
        : mode === "workArea" ? "Stretch Work"
        : mode === "comp" ? "Stretch Comp"
        : mode === "customDuration" ? ("Stretch " + dur + (unit === "frames" ? "f" : "s"))
        : ("Stretch " + pct + "%");
      return {
        id: mode === "layer" ? "time_stretch_layer"
          : mode === "workArea" ? "time_stretch_work"
          : mode === "comp" ? "time_stretch_comp"
          : ("time_ks_" + slug(mode + "_" + (mode === "customDuration" ? dur + unit + anchor : pct + anchor))),
        kind: "action",
        tag: "TIME",
        label: lbl,
        route: "time.stretchKeyframes",
        payload: {
          mode: mode,
          scope: el("ks-scope").value,
          timingMode: el("ks-timing").value,
          snapToFrames: el("ks-snap").checked,
          anchor: anchor,
          duration: dur,
          unit: unit,
          percent: pct
        }
      };
    }
    if (btn.hasAttribute("data-ease")) {
      var easeKey = btn.getAttribute("data-ease");
      return {
        id: "time_ease_" + slug(easeKey),
        kind: "action",
        tag: "EASE",
        label: btn.textContent.trim(),
        route: "time.applyEasingPreset",
        payload: { preset: easeKey }
      };
    }
    if (id === "btn-ease-custom") {
      var ein = parseFloat(el("ease-in").value);
      var eout = parseFloat(el("ease-out").value);
      return {
        id: "time_ease_c_" + ein + "_" + eout,
        kind: "action",
        tag: "EASE",
        label: "Ease " + ein + "/" + eout,
        route: "time.applyEasingPreset",
        payload: { preset: "custom", inInfluence: ein, outInfluence: eout }
      };
    }
    if (id === "btn-time-remap") {
      return { id: "time_remap", kind: "action", tag: "TIME", label: "Time Remap", route: "time.enableTimeRemap", payload: {} };
    }
    if (id === "btn-freeze-hold") {
      return { id: "time_freeze_hold", kind: "action", tag: "TIME", label: "Freeze Hold", route: "time.freezeFrameAtCTI", payload: { mode: "hold" } };
    }
    if (id === "btn-freeze-split") {
      return { id: "time_freeze_split", kind: "action", tag: "TIME", label: "Freeze Split", route: "time.freezeFrameAtCTI", payload: { mode: "split" } };
    }
    if (id === "btn-split-cti") {
      return { id: "time_split_cti", kind: "action", tag: "TIME", label: "Split at CTI", route: "time.splitLayers", payload: { mode: "cti" } };
    }
    if (id === "btn-split-markers") {
      return { id: "time_split_markers", kind: "action", tag: "TIME", label: "Split Markers", route: "time.splitLayers", payload: { mode: "markers" } };
    }
    if (id === "btn-add-markers") {
      var mkMode = el("mk-mode").value;
      var mkVal = parseFloat(el("mk-val").value);
      var mkTarget = el("mk-target").value;
      var mkLabel = el("mk-label").value;
      return {
        id: "time_mk_" + slug(mkMode + "_" + mkVal + "_" + mkTarget + "_" + mkLabel),
        kind: "action",
        tag: "MARK",
        label: mkMode === "bpm" ? (mkVal + " BPM") : ("Every " + mkVal + "f"),
        route: "time.addBeatMarkers",
        payload: { mode: mkMode, target: mkTarget, bpm: mkVal, frames: mkVal, label: mkLabel }
      };
    }

    // LAYERS tab
    if (btn.classList.contains("anchor-cell")) {
      var ax = parseFloat(btn.getAttribute("data-x"));
      var ay = parseFloat(btn.getAttribute("data-y"));
      var title = btn.getAttribute("title") || ("Anchor " + ax + "," + ay);
      return {
        id: "layers_anchor_" + slug(ax + "_" + ay),
        kind: "action",
        tag: "ANCHOR",
        label: title,
        route: "layers.setAnchorPoint",
        payload: { x: ax, y: ay }
      };
    }
    if (btn.hasAttribute("data-create")) {
      var kind = btn.getAttribute("data-create");
      var solidColor = el("solid-color") ? el("solid-color").value : "#0A0A0A";
      var createId = kind === "solid"
        ? (solidColor.toUpperCase() === "#0A0A0A" ? "layers_create_solid" : ("layers_create_solid_" + slug(solidColor)))
        : (kind === "adjustment" ? "layers_create_adj" : kind === "camera" ? "layers_create_cam" : ("layers_create_" + slug(kind)));
      return {
        id: createId,
        kind: "action",
        tag: "LAYER",
        label: kind === "solid" ? ("Solid " + solidColor) : btn.textContent.trim(),
        route: "layers.quickCreate",
        payload: kind === "solid" ? { kind: kind, color: solidColor } : { kind: kind }
      };
    }
    if (id === "btn-precomp") {
      var pcMode = el("pc-mode").value;
      var pcTrim = el("pc-trim").checked;
      var pcMove = el("pc-move").checked;
      var pcId = (pcTrim && pcMove && !el("pc-name").value)
        ? (pcMode === "individual" ? "layers_precomp_ind" : "layers_precomp_grp")
        : ("layers_precomp_" + slug(pcMode + "_" + pcTrim + "_" + pcMove + "_" + el("pc-name").value));
      return {
        id: pcId,
        kind: "action",
        tag: "LAYER",
        label: pcMode === "individual" ? "Precomp Each" : "Precomp",
        route: "layers.smartPrecompose",
        payload: { mode: pcMode, name: el("pc-name").value, trim: pcTrim, moveAllAttributes: pcMove }
      };
    }
    if (id === "btn-sequence") {
      var gap = parseFloat(el("seq-gap").value);
      var ord = el("seq-order").value;
      return {
        id: "layers_seq_" + slug(gap + "_" + ord),
        kind: "action",
        tag: "LAYER",
        label: "Seq " + gap + "f",
        route: "layers.sequenceLayers",
        payload: { gapFrames: gap, order: ord }
      };
    }
    if (btn.hasAttribute("data-tf")) {
      var tf = btn.getAttribute("data-tf");
      var tfMap = {
        workArea: "layers_trim_work",
        comp: "layers_trim_comp",
        ctiIn: "layers_trim_in",
        ctiOut: "layers_trim_out",
        fitWidth: "layers_fit_w",
        fitHeight: "layers_fit_h",
        fitFill: "layers_fit_fill"
      };
      return {
        id: tfMap[tf] || ("layers_tf_" + slug(tf)),
        kind: "action",
        tag: (tf.indexOf("fit") === 0) ? "FIT" : "TRIM",
        label: btn.textContent.trim().replace(" (Cover)", ""),
        route: "layers.trimOrFit",
        payload: { action: tf }
      };
    }

    // TYPE tab
    if (btn.hasAttribute("data-split")) {
      var sm = btn.getAttribute("data-split");
      var hideOrig = el("type-hide-orig") ? el("type-hide-orig").checked : true;
      return {
        id: "type_split_" + slug(sm),
        kind: "action",
        tag: "TYPE",
        label: "Split " + btn.textContent.trim(),
        route: "type.splitTextLayer",
        payload: { mode: sm, hideOriginal: hideOrig }
      };
    }
    if (btn.hasAttribute("data-title")) {
      var tk = btn.getAttribute("data-title");
      var ttxt = el("type-preset-text") ? el("type-preset-text").value : "";
      return {
        id: "type_title_" + slug(tk + (ttxt ? "_" + ttxt : "")),
        kind: "action",
        tag: "TYPE",
        label: ttxt ? ttxt : btn.textContent.trim(),
        route: "type.createTitlePreset",
        payload: { kind: tk, text: ttxt }
      };
    }
    if (btn.hasAttribute("data-anim")) {
      var ak = btn.getAttribute("data-anim");
      var adur = parseFloat(el("type-anim-dur").value);
      return {
        id: "type_anim_" + slug(ak + "_" + adur),
        kind: "action",
        tag: "TYPE",
        label: btn.textContent.trim(),
        route: "type.addTextAnimator",
        payload: { kind: ak, duration: adur }
      };
    }
    if (btn.hasAttribute("data-align")) {
      var al = btn.getAttribute("data-align");
      return {
        id: "type_align_" + slug(al),
        kind: "action",
        tag: "ALIGN",
        label: btn.textContent.trim(),
        route: "type.alignAndJustify",
        payload: { action: al }
      };
    }

    // FX tab
    if (btn.hasAttribute("data-expr")) {
      var ek = btn.getAttribute("data-expr");
      var exprMap = {
        loopCycle: "fx_loop",
        loopPingpong: "fx_pingpong",
        bounce: "fx_bounce",
        steadySpin: "fx_spin"
      };
      return {
        id: exprMap[ek] || ("fx_expr_" + slug(ek)),
        kind: "action",
        tag: "EXPR",
        label: ek === "clear" ? "Clear Expr" : btn.textContent.trim(),
        route: "fx.applyExpression",
        payload: { kind: ek }
      };
    }
    if (id === "btn-wiggle") {
      var freq = parseFloat(el("expr-freq").value);
      var amp = parseFloat(el("expr-amp").value);
      return {
        id: "fx_wiggle_" + slug(freq + "_" + amp),
        kind: "action",
        tag: "EXPR",
        label: "Wiggle " + freq + "/" + amp,
        route: "fx.applyExpression",
        payload: { kind: "wiggle", freq: freq, amp: amp }
      };
    }
    if (btn.hasAttribute("data-reset")) {
      var rt = btn.getAttribute("data-reset");
      var rk = el("reset-keys") ? el("reset-keys").checked : false;
      return {
        id: "fx_reset_" + slug(rt + (rk ? "_k" : "")),
        kind: "action",
        tag: "RESET",
        label: (rt === "all" ? "Reset All" : "Reset " + btn.textContent.trim()) + (rk ? "*" : ""),
        route: "fx.resetTransforms",
        payload: { target: rt, removeKeys: rk }
      };
    }
    if (id === "btn-rn-apply") {
      return {
        id: "fx_rn_" + slug((el("rn-prefix").value || "") + "_" + (el("rn-suffix").value || "") + "_" + (el("rn-base").value || "") + "_" + el("rn-seq").checked),
        kind: "action",
        tag: "RENAME",
        label: el("rn-base").value ? ("Rename: " + el("rn-base").value) : "Batch Rename",
        route: "fx.batchRename",
        payload: {
          find: el("rn-find").value,
          replace: el("rn-replace").value,
          prefix: el("rn-prefix").value,
          suffix: el("rn-suffix").value,
          baseName: el("rn-base").value,
          addSequence: el("rn-seq").checked,
          startNum: 1
        }
      };
    }
    if (id === "btn-org-bins" || id === "btn-proj-organize") {
      return { id: "fx_org_bins", kind: "action", tag: "PROJ", label: "Organize Files", route: "fx.organizeBins", payload: {} };
    }
    if (id === "btn-purge-unused" || id === "btn-del-unused-media") {
      return { id: "fx_purge_unused", kind: "action", tag: "PROJ", label: "Unused Media", route: "fx.purgeUnusedConfirmed", payload: {} };
    }
    if (id === "btn-cc-repetile") {
      return { id: "tools_cc_repetile", kind: "action", tag: "LAYER", label: "CC Repetile", route: "tools.applyCCRepetile", payload: {} };
    }
    if (id === "btn-pc-each") {
      return { id: "layers_precomp_ind", kind: "action", tag: "LAYER", label: "Precomp Each", route: "layers.smartPrecompose", payload: { mode: "individual", trim: true, moveAllAttributes: true } };
    }
    if (id === "btn-pc-all") {
      return { id: "layers_precomp_grp", kind: "action", tag: "LAYER", label: "Precomp", route: "layers.smartPrecompose", payload: { mode: "group", trim: true, moveAllAttributes: true } };
    }
    if (id === "btn-unprecomp") {
      return { id: "layers_unprecomp", kind: "action", tag: "LAYER", label: "Un-Precomp", route: "layers.unPrecompose", payload: {} };
    }
    if (id === "btn-stretch-clip") {
      return {
        id: "time_stretch_layer",
        kind: "action",
        tag: "TIME",
        label: "Stretch Clip",
        route: "time.stretchKeyframes",
        payload: { mode: "layer", scope: "selected", timingMode: "group", snapToFrames: false }
      };
    }
    if (id === "btn-align-start") {
      return { id: "tools_align_start", kind: "action", tag: "TIME", label: "Align Start", route: "tools.alignStartEndWorkArea", payload: { edge: "start" } };
    }
    if (id === "btn-align-end") {
      return { id: "tools_align_end", kind: "action", tag: "TIME", label: "Align End", route: "tools.alignStartEndWorkArea", payload: { edge: "end" } };
    }
    if (btn.classList.contains("comp-align-cell")) {
      var cx = parseFloat(btn.getAttribute("data-x"));
      var cy = parseFloat(btn.getAttribute("data-y"));
      var cTitle = (btn.getAttribute("title") || "Comp Align").replace(/^Comp Align:\s*/, "");
      return { id: "tools_calign_" + slug(cx + "_" + cy), kind: "action", tag: "ALIGN", label: cTitle, route: "tools.alignToComp", payload: { x: cx, y: cy } };
    }
    if (id === "btn-align-split") {
      return { id: "time_split_cti", kind: "action", tag: "TIME", label: "Quick Split", route: "time.splitLayers", payload: { mode: "cti" } };
    }
    if (id === "btn-align-markers") {
      return { id: "tools_align_markers", kind: "action", tag: "ALIGN", label: "To Markers", route: "tools.alignToMarkers", payload: {} };
    }
    if (id === "btn-render-frame") {
      return { id: "tools_render_frame", kind: "action", tag: "PROJ", label: "Render Frame", route: "tools.renderCurrentFrame", payload: {} };
    }
    if (id === "btn-scene-detect") {
      return { id: "tools_scene_detect", kind: "action", tag: "PROJ", label: "Scene Detect", route: "tools.sceneEditDetection", payload: {} };
    }
    if (id === "btn-fx-copy-all") {
      return { id: "tools_copy_all_fx", kind: "action", tag: "FX", label: "Copy All FX", route: "tools.copyEffects", payload: { mode: "all" } };
    }
    if (id === "btn-fx-copy-sel") {
      return { id: "tools_copy_sel_fx", kind: "action", tag: "FX", label: "Copy Sel FX", route: "tools.copyEffects", payload: { mode: "selected" } };
    }
    if (id === "btn-fx-paste") {
      return { id: "tools_paste_fx", kind: "action", tag: "FX", label: "Paste FX", route: "tools.pasteEffects", payload: {} };
    }
    if (id === "btn-fx-purge-cache" || id === "btn-more-purge") {
      return { id: "tools_purge_cache", kind: "action", tag: "SYS", label: "Purge Cache", route: "tools.purgeCache", payload: {} };
    }
    if (id === "btn-comp-settings") {
      return { id: "tools_comp_settings", kind: "action", tag: "COMP", label: "Comp Settings", route: "tools.openCompSettings", payload: {} };
    }
    if (id === "btn-dup-layers") {
      return { id: "tools_dup_layers", kind: "action", tag: "LAYER", label: "Duplicate", route: "tools.duplicateSelectedLayers", payload: {} };
    }
    if (id === "btn-reset-anchor") {
      return { id: "layers_anchor_c", kind: "action", tag: "ANCHOR", label: "Reset Anchor", route: "layers.setAnchorPoint", payload: { x: 0.5, y: 0.5 } };
    }

    return null;
  }

  function wireGlobalContextMenu() {
    document.addEventListener("contextmenu", function (ev) {
      // Let specialized handlers in Fav, Graph tiles, Presets list, and Snippets handle themselves.
      if (ev.defaultPrevented) { return; }
      var target = ev.target;
      if (!target || !target.closest) { return; }
      if (target.closest("#panel-fav, #graph-grid, #preset-list, #snippet-list")) { return; }

      var btn = target.closest("button[data-action-btn='true']");
      if (!btn) { return; }
      var favItem = resolveButtonFavorite(btn);
      if (!favItem) { return; }

      ev.preventDefault();
      var already = hasId(favItem.id);
      var menu = [
        {
          label: already ? "Update in Favorites" : ("Add \"" + favItem.label + "\" to Favorites"),
          onClick: function () { addItem(favItem); }
        }
      ];
      if (already) {
        menu.push({
          label: "Remove from Favorites",
          danger: true,
          onClick: function () { removeItem(favItem.id); }
        });
      }
      global.MilUI.showContextMenu(ev.clientX, ev.clientY, menu);
    });
  }

  global.MilFavorites = {
    addItem: addItem,
    removeItem: removeItem,
    hasId: hasId,
    wireGlobalContextMenu: wireGlobalContextMenu
  };

  global.MilUI.modules.fav = { init: init };
}(window));
