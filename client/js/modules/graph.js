/*
 * Mil-Extension — GRAPH Curve Editor UI Module
 * Flow-inspired interactive cubic-bezier editor styled strictly with method-patcher tokens.
 */
(function (global) {
  "use strict";

  var SVG_NS = "http://www.w3.org/2000/svg";
  var curve = [0.42, 0.0, 0.58, 1.0];
  var direction = "both"; // "out" | "both" | "in"
  var selectedPresetIdx = -1;
  var store = { activePackId: "default", packs: [] };

  // Editor coordinate system (Flow-style 1:1 square unit box + animated auto-zoom on Y overshoot)
  var VIEW_W = 280;
  var VIEW_H = 176;
  var PAD_Y = 14;
  var BASE_SCALE = VIEW_H - PAD_Y * 2; // 148px true square at 100% zoom
  var CX = VIEW_W * 0.5;
  var CY = VIEW_H * 0.5;
  var userZoom = 1.0;
  var camScale = BASE_SCALE;
  var camMidY = 0.5;

  function toSvgX(x) { return CX + (x - 0.5) * camScale; }
  function toSvgY(y) { return CY + (camMidY - y) * camScale; }
  function fromSvgX(sx) { return 0.5 + (sx - CX) / camScale; }
  function fromSvgY(sy) { return camMidY - (sy - CY) / camScale; }

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function round2(v) { return Math.round(v * 100) / 100; }

  function fmtCurve(arr) {
    return arr.map(function (n) { return n.toFixed(2); }).join(", ");
  }

  function makeSvgEl(tag, attrs) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) {
          node.setAttribute(k, String(attrs[k]));
        }
      }
    }
    return node;
  }

  function getActivePack() {
    for (var i = 0; i < store.packs.length; i++) {
      if (store.packs[i].id === store.activePackId) {
        return store.packs[i];
      }
    }
    return store.packs.length ? store.packs[0] : null;
  }

  function buildThumbSvg(vals) {
    var w = 44;
    var h = 44;
    var minY = Math.min(0, vals[1], vals[3]);
    var maxY = Math.max(1, vals[1], vals[3]);
    var pad = 6;
    var spanY = Math.max(1, maxY - minY);
    var mapX = function (x) { return pad + x * (w - pad * 2); };
    var mapY = function (y) { return pad + (maxY - y) / spanY * (h - pad * 2); };

    var svg = makeSvgEl("svg", { viewBox: "0 0 " + w + " " + h, width: w, height: h, "class": "graph-thumb-svg" });
    var x0 = mapX(0), y0 = mapY(0);
    var x1 = mapX(vals[0]), y1 = mapY(vals[1]);
    var x2 = mapX(vals[2]), y2 = mapY(vals[3]);
    var x3 = mapX(1), y3 = mapY(1);

    svg.appendChild(makeSvgEl("line", { x1: x0, y1: y0, x2: x1, y2: y1, stroke: "rgba(0,111,238,0.45)", "stroke-width": 1 }));
    svg.appendChild(makeSvgEl("line", { x1: x3, y1: y3, x2: x2, y2: y2, stroke: "rgba(0,111,238,0.45)", "stroke-width": 1 }));
    svg.appendChild(makeSvgEl("path", {
      d: "M " + x0 + " " + y0 + " C " + x1 + " " + y1 + ", " + x2 + " " + y2 + ", " + x3 + " " + y3,
      fill: "none",
      stroke: "#f4f4f5",
      "stroke-width": 1.8,
      "stroke-linecap": "round"
    }));
    svg.appendChild(makeSvgEl("circle", { cx: x1, cy: y1, r: 2, fill: "#38BDF8" }));
    svg.appendChild(makeSvgEl("circle", { cx: x2, cy: y2, r: 2, fill: "#38BDF8" }));
    return svg;
  }

  function init(panel) {
    panel.innerHTML = [
      '<article class="card graph-editor-card">',
      '  <div class="graph-canvas-wrap">',
      '    <svg id="graph-svg" class="graph-svg" viewBox="0 0 ' + VIEW_W + ' ' + VIEW_H + '" aria-label="Cubic bezier curve editor"></svg>',
      '  </div>',
      '  <div class="graph-meta-row">',
      '    <span id="graph-inf-readout" class="card-meta">Out 42% · In 42%</span>',
      '    <label class="graph-speed-toggle"><input id="graph-show-speed" type="checkbox" checked><span>Speed overlay</span></label>',
      '  </div>',

      '  <div class="graph-readout-row">',
      '    <button id="btn-graph-read" class="icon-btn" type="button" title="Read curve from selected keyframes" aria-label="Read curve" data-action-btn="true">',
      '      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path><polyline points="10 17 15 12 10 7"></polyline><line x1="15" y1="12" x2="3" y2="12"></line></svg>',
      '    </button>',
      '    <input id="graph-values" class="input graph-values-input" type="text" value="0.42, 0.00, 0.58, 1.00" aria-label="Cubic bezier values x1, y1, x2, y2" title="Type or paste 4 values (Shift-drag snaps to 0.05)">',
      '    <button id="btn-graph-star" class="icon-btn" type="button" title="Save current curve to active pack" aria-label="Save curve preset">',
      '      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>',
      '    </button>',
      '  </div>',

      '  <div id="graph-save-row" class="input-inline is-hidden">',
      '    <input id="graph-save-name" class="input" type="text" placeholder="Curve name (optional)">',
      '    <button id="btn-graph-save-confirm" class="btn btn--primary btn--sm" type="button" data-action-btn="true">Save</button>',
      '    <button id="btn-graph-save-cancel" class="btn btn--secondary btn--sm" type="button">Cancel</button>',
      '  </div>',

      '  <div class="graph-apply-row">',
      '    <div class="segmented graph-dir-seg" role="group" aria-label="Ease direction">',
      '      <button class="seg-btn graph-dir-btn" type="button" data-dir="out" title="Ease Out (left key outgoing handle)">',
      '        <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M10.5 3L5 8l5.5 5H7.5L2 8l5.5-5z"/></svg>',
      '      </button>',
      '      <button class="seg-btn graph-dir-btn is-active" type="button" data-dir="both" title="Ease In & Out (both handles)">',
      '        <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M3 2h10l-4 6 4 6H3l4-6z"/></svg>',
      '      </button>',
      '      <button class="seg-btn graph-dir-btn" type="button" data-dir="in" title="Ease In (right key incoming handle)">',
      '        <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor"><path d="M5.5 3L11 8l-5.5 5h3L14 8 8.5 3z"/></svg>',
      '      </button>',
      '    </div>',
      '    <button id="btn-graph-apply" class="btn btn--primary graph-apply-btn" type="button" data-action-btn="true">Apply</button>',
      '  </div>',
      '</article>',

      '<article class="card graph-library-card">',
      '  <div class="graph-pack-bar">',
      '    <select id="graph-pack-select" class="select graph-pack-select" aria-label="Graph preset pack"></select>',
      '    <button id="btn-pack-new" class="icon-btn" type="button" title="New pack" aria-label="New pack">+</button>',
      '    <button id="btn-pack-import" class="icon-btn" type="button" title="Import .flow or .json pack" aria-label="Import graph pack" data-action-btn="true">',
      '      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>',
      '    </button>',
      '    <button id="btn-pack-export" class="icon-btn" type="button" title="Export active pack as JSON" aria-label="Export JSON" data-action-btn="true">',
      '      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>',
      '    </button>',
      '    <button id="btn-pack-delete" class="icon-btn" type="button" title="Delete active pack" aria-label="Delete pack">',
      '      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>',
      '    </button>',
      '  </div>',

      '  <div id="graph-pack-new-row" class="input-inline is-hidden">',
      '    <input id="graph-pack-name" class="input" type="text" placeholder="Pack name">',
      '    <button id="btn-pack-create-confirm" class="btn btn--primary btn--sm" type="button" data-action-btn="true">Create</button>',
      '    <button id="btn-pack-create-cancel" class="btn btn--secondary btn--sm" type="button">Cancel</button>',
      '  </div>',

      '  <div id="graph-grid" class="graph-grid" title="Click: load · Double-click: apply · Right-click: pin to Fav · Shift-drag: snap 0.05"></div>',
      '</article>'
    ].join("\n");

    var el = global.MilUI.el;
    var svg = el("graph-svg");
    var valInput = el("graph-values");
    var dragging = null; // 1 for out-handle, 2 for in-handle
    var animFrameId = null;
    var camFrameId = null;
    var lastCamTime = 0;
    var prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function getTargetCamera() {
      var minY = Math.min(0, curve[1], curve[3]);
      var maxY = Math.max(1, curve[1], curve[3]);
      var spanY = Math.max(1, maxY - minY);
      return {
        scale: clamp((BASE_SCALE / spanY) * userZoom, BASE_SCALE * 0.24, BASE_SCALE * 2.0),
        midY: (minY + maxY) * 0.5
      };
    }

    function ensureCameraLoop(instant) {
      var target = getTargetCamera();
      if (instant || prefersReduced || !window.requestAnimationFrame) {
        camScale = target.scale;
        camMidY = target.midY;
        if (camFrameId !== null) {
          window.cancelAnimationFrame(camFrameId);
          camFrameId = null;
        }
        renderCurve(true);
        return;
      }
      var settled = Math.abs(target.scale - camScale) < 0.08 && Math.abs(target.midY - camMidY) < 0.0005;
      if (settled) {
        camScale = target.scale;
        camMidY = target.midY;
        return;
      }
      if (camFrameId !== null) { return; }
      lastCamTime = (window.performance && window.performance.now) ? window.performance.now() : Date.now();
      function stepCam(now) {
        var dt = Math.min(0.05, Math.max(0.001, (now - lastCamTime) / 1000));
        lastCamTime = now;
        var tgt = getTargetCamera();
        // Smooth exponential damping (~14/sec) for crisp Flow-style auto zoom in/out
        var alpha = 1 - Math.exp(-14 * dt);
        camScale += (tgt.scale - camScale) * alpha;
        camMidY += (tgt.midY - camMidY) * alpha;
        var done = Math.abs(tgt.scale - camScale) < 0.08 && Math.abs(tgt.midY - camMidY) < 0.0005;
        if (done) {
          camScale = tgt.scale;
          camMidY = tgt.midY;
          camFrameId = null;
          renderCurve(true);
        } else {
          renderCurve(true);
          camFrameId = window.requestAnimationFrame(stepCam);
        }
      }
      camFrameId = window.requestAnimationFrame(stepCam);
    }

    function cancelCurveAnim() {
      if (animFrameId !== null) {
        window.cancelAnimationFrame(animFrameId);
        animFrameId = null;
      }
    }

    function animateCurveTo(targetVals, durationMs) {
      cancelCurveAnim();
      var from = curve.slice(0);
      var to = targetVals.slice(0);
      if (prefersReduced || !window.requestAnimationFrame) {
        curve = to;
        ensureCameraLoop(true);
        return;
      }
      var dur = durationMs || 240;
      var start = (window.performance && window.performance.now) ? window.performance.now() : Date.now();
      var changed = false;
      for (var c = 0; c < 4; c++) {
        if (Math.abs(to[c] - from[c]) > 0.001) { changed = true; break; }
      }
      if (!changed) {
        curve = to;
        renderCurve();
        return;
      }

      function step(now) {
        var t = Math.min(1, Math.max(0, (now - start) / dur));
        // Cubic ease-out for crisp Flow-like snap
        var e = 1 - Math.pow(1 - t, 3);
        curve = [
          from[0] + (to[0] - from[0]) * e,
          from[1] + (to[1] - from[1]) * e,
          from[2] + (to[2] - from[2]) * e,
          from[3] + (to[3] - from[3]) * e
        ];
        renderCurve();
        if (t < 1) {
          animFrameId = window.requestAnimationFrame(step);
        } else {
          curve = to;
          renderCurve();
          animFrameId = null;
        }
      }
      animFrameId = window.requestAnimationFrame(step);
    }

    // Subtle full-bleed Flow-style background grid pattern (scales smoothly with camera)
    var defs = makeSvgEl("defs");
    var bgPattern = makeSvgEl("pattern", {
      id: "graph-bg-grid",
      patternUnits: "userSpaceOnUse",
      width: BASE_SCALE / 4,
      height: BASE_SCALE / 4
    });
    var bgPatternPath = makeSvgEl("path", {
      fill: "none",
      stroke: "rgba(255,255,255,0.045)",
      "stroke-width": 1
    });
    bgPattern.appendChild(bgPatternPath);
    defs.appendChild(bgPattern);
    svg.appendChild(defs);

    var bgGridRect = makeSvgEl("rect", {
      x: 0,
      y: 0,
      width: VIEW_W,
      height: VIEW_H,
      fill: "url(#graph-bg-grid)"
    });
    svg.appendChild(bgGridRect);

    // Highlighted [0, 1] x [0, 1] unit box with clearer inner grid & blue X/Y axes
    var unitBoxFill = makeSvgEl("rect", {
      fill: "rgba(255,255,255,0.014)"
    });
    svg.appendChild(unitBoxFill);

    var gridGroup = makeSvgEl("g", { "class": "graph-grid-lines" });
    var vLines = [];
    var hLines = [];
    var steps = 4;
    for (var gi = 0; gi <= steps; gi++) {
      var isAxisV = (gi === 0);
      var isAxisH = (gi === 0);
      var isEdge = (gi === steps);
      var vStroke = isAxisV ? "rgba(0,111,238,0.8)" : (isEdge ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.105)");
      var hStroke = isAxisH ? "rgba(0,111,238,0.8)" : (isEdge ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.105)");
      var vl = makeSvgEl("line", { stroke: vStroke, "stroke-width": isAxisV ? 1.2 : 1 });
      var hl = makeSvgEl("line", { stroke: hStroke, "stroke-width": isAxisH ? 1.2 : 1 });
      vLines.push(vl);
      hLines.push(hl);
      gridGroup.appendChild(vl);
      gridGroup.appendChild(hl);
    }
    svg.appendChild(gridGroup);

    var speedPath = makeSvgEl("path", {
      fill: "none",
      stroke: "rgba(245,165,36,0.58)",
      "stroke-width": 1.35,
      "stroke-dasharray": "3 3"
    });
    var curvePath = makeSvgEl("path", {
      fill: "none",
      stroke: "#ffffff",
      "stroke-width": 2.5,
      "stroke-linecap": "round"
    });
    var handleLine1 = makeSvgEl("line", { stroke: "rgba(56,189,248,0.75)", "stroke-width": 1.5 });
    var handleLine2 = makeSvgEl("line", { stroke: "rgba(56,189,248,0.75)", "stroke-width": 1.5 });
    var anchorStart = makeSvgEl("circle", { cx: toSvgX(0), cy: toSvgY(0), r: 3, fill: "#a1a1aa" });
    var anchorEnd = makeSvgEl("circle", { cx: toSvgX(1), cy: toSvgY(1), r: 3, fill: "#a1a1aa" });
    var handle1 = makeSvgEl("circle", { r: 6.5, fill: "#006FEE", stroke: "#ffffff", "stroke-width": 2, "class": "graph-handle" });
    var handle2 = makeSvgEl("circle", { r: 6.5, fill: "#006FEE", stroke: "#ffffff", "stroke-width": 2, "class": "graph-handle" });

    svg.appendChild(speedPath);
    svg.appendChild(handleLine1);
    svg.appendChild(handleLine2);
    svg.appendChild(curvePath);
    svg.appendChild(anchorStart);
    svg.appendChild(anchorEnd);
    svg.appendChild(handle1);
    svg.appendChild(handle2);

    function computeSpeedPath(vals) {
      var x1 = vals[0], y1 = vals[1], x2 = vals[2], y2 = vals[3];
      var samples = 36;
      var pts = [];
      var maxS = 0.001;
      for (var i = 0; i <= samples; i++) {
        var u = i / samples;
        var om = 1 - u;
        var t = 3 * om * om * u * x1 + 3 * om * u * u * x2 + u * u * u;
        var dx = 3 * om * om * x1 + 6 * om * u * (x2 - x1) + 3 * u * u * (1 - x2);
        var dy = 3 * om * om * y1 + 6 * om * u * (y2 - y1) + 3 * u * u * (1 - y2);
        var spd = Math.abs(dx) > 0.001 ? (dy / dx) : (dy >= 0 ? 12 : -12);
        spd = clamp(spd, -12, 12);
        pts.push({ t: clamp(t, 0, 1), s: spd });
        if (Math.abs(spd) > maxS) { maxS = Math.abs(spd); }
      }
      var d = [];
      for (var j = 0; j < pts.length; j++) {
        var norm = clamp(pts[j].s / maxS, -0.35, 1.0);
        d.push((j === 0 ? "M " : "L ") + toSvgX(pts[j].t).toFixed(1) + " " + toSvgY(norm).toFixed(1));
      }
      return d.join(" ");
    }

    function renderGrid() {
      var y0 = toSvgY(0);
      var y1 = toSvgY(1);
      var x0 = toSvgX(0);
      var x1 = toSvgX(1);

      // Sync infinite background grid cell size & origin with the unit box
      var cell = Math.max(8, camScale / steps);
      bgPattern.setAttribute("width", cell.toFixed(3));
      bgPattern.setAttribute("height", cell.toFixed(3));
      bgPattern.setAttribute("x", x0.toFixed(3));
      bgPattern.setAttribute("y", y1.toFixed(3));
      bgPatternPath.setAttribute("d", "M " + cell.toFixed(3) + " 0 L 0 0 0 " + cell.toFixed(3));

      unitBoxFill.setAttribute("x", x0);
      unitBoxFill.setAttribute("y", y1);
      unitBoxFill.setAttribute("width", Math.max(0, x1 - x0));
      unitBoxFill.setAttribute("height", Math.max(0, y0 - y1));

      for (var i = 0; i <= steps; i++) {
        var frac = i / steps;
        var gx = toSvgX(frac);
        var gy = toSvgY(frac);
        vLines[i].setAttribute("x1", gx);
        vLines[i].setAttribute("y1", y0);
        vLines[i].setAttribute("x2", gx);
        vLines[i].setAttribute("y2", y1);
        hLines[i].setAttribute("x1", x0);
        hLines[i].setAttribute("y1", gy);
        hLines[i].setAttribute("x2", x1);
        hLines[i].setAttribute("y2", gy);
      }
      anchorStart.setAttribute("cx", x0);
      anchorStart.setAttribute("cy", y0);
      anchorEnd.setAttribute("cx", x1);
      anchorEnd.setAttribute("cy", y1);
    }

    function renderCurve(fromCamLoop) {
      if (!fromCamLoop) {
        ensureCameraLoop(false);
      }
      renderGrid();
      var x0 = toSvgX(0), y0 = toSvgY(0);
      var x1 = toSvgX(curve[0]), y1 = toSvgY(curve[1]);
      var x2 = toSvgX(curve[2]), y2 = toSvgY(curve[3]);
      var x3 = toSvgX(1), y3 = toSvgY(1);

      var d = "M " + x0 + " " + y0 + " C " + x1 + " " + y1 + ", " + x2 + " " + y2 + ", " + x3 + " " + y3;
      curvePath.setAttribute("d", d);

      var showSpeed = el("graph-show-speed") && el("graph-show-speed").checked;
      speedPath.style.display = showSpeed ? "" : "none";
      if (showSpeed) {
        speedPath.setAttribute("d", computeSpeedPath(curve));
      }

      handleLine1.setAttribute("x1", x0);
      handleLine1.setAttribute("y1", y0);
      handleLine1.setAttribute("x2", x1);
      handleLine1.setAttribute("y2", y1);
      handle1.setAttribute("cx", x1);
      handle1.setAttribute("cy", y1);

      handleLine2.setAttribute("x1", x3);
      handleLine2.setAttribute("y1", y3);
      handleLine2.setAttribute("x2", x2);
      handleLine2.setAttribute("y2", y2);
      handle2.setAttribute("cx", x2);
      handle2.setAttribute("cy", y2);

      var showOut = (direction === "out" || direction === "both");
      var showIn = (direction === "in" || direction === "both");
      handle1.style.opacity = showOut ? "1" : "0.35";
      handleLine1.style.opacity = showOut ? "1" : "0.25";
      handle2.style.opacity = showIn ? "1" : "0.35";
      handleLine2.style.opacity = showIn ? "1" : "0.25";

      var outInf = Math.round(clamp(curve[0] * 100, 0.1, 100));
      var inInf = Math.round(clamp((1 - curve[2]) * 100, 0.1, 100));
      var infEl = el("graph-inf-readout");
      if (infEl) {
        var effectiveZoom = camScale / BASE_SCALE;
        var zoomTag = Math.abs(effectiveZoom - 1) > 0.02 ? (" · " + Math.round(effectiveZoom * 100) + "%") : "";
        infEl.textContent = "Out " + outInf + "% · In " + inInf + "%" + zoomTag;
      }

      valInput.value = fmtCurve(curve);
    }

    el("graph-show-speed").addEventListener("change", function () { renderCurve(); });

    // Scrollwheel zoom on the curve editor (double-click canvas to smoothly reset zoom)
    var canvasWrap = svg.parentNode;
    if (canvasWrap) {
      canvasWrap.title = "Drag handles outside box for auto-zoom · Scroll to zoom · Double-click to reset";
      canvasWrap.addEventListener("wheel", function (ev) {
        ev.preventDefault();
        var factor = ev.deltaY < 0 ? 1.12 : (1 / 1.12);
        userZoom = clamp(userZoom * factor, 0.4, 2.0);
        ensureCameraLoop(false);
      }, { passive: false });
      canvasWrap.addEventListener("dblclick", function (ev) {
        if (ev.target === handle1 || ev.target === handle2) { return; }
        userZoom = 1.0;
        ensureCameraLoop(false);
      });
    }

    var dragOffsetX = 0;
    var dragStartSvgY = 0;
    var dragStartValY = 0;
    var dragRefScale = BASE_SCALE;

    function clientToSvg(ev) {
      if (svg.createSVGPoint && svg.getScreenCTM) {
        var ctm = svg.getScreenCTM();
        if (ctm) {
          var p = svg.createSVGPoint();
          p.x = ev.clientX;
          p.y = ev.clientY;
          var local = p.matrixTransform(ctm.inverse());
          return [local.x, local.y];
        }
      }
      var rect = svg.getBoundingClientRect();
      return [
        (ev.clientX - rect.left) * (VIEW_W / rect.width),
        (ev.clientY - rect.top) * (VIEW_H / rect.height)
      ];
    }

    function clientToNormalized(ev) {
      var sp = clientToSvg(ev);
      // Scale X click offset proportionally so horizontal tracking stays glued to the pointer while auto-zooming
      var scaledOffX = dragOffsetX * (camScale / dragRefScale);
      var nx = clamp(fromSvgX(sp[0] - scaledOffX), 0, 1);
      // Use fixed dragRefScale for Y deltas to prevent runaway feedback while camera smoothly zooms out/in
      var ny = clamp(dragStartValY - (sp[1] - dragStartSvgY) / dragRefScale, -2.5, 3.5);
      if (ev.shiftKey) {
        nx = Math.round(nx * 20) / 20;
        ny = Math.round(ny * 20) / 20;
      }
      return [round2(nx), round2(ny)];
    }

    handle1.addEventListener("mousedown", function (ev) {
      ev.preventDefault();
      cancelCurveAnim();
      var sp = clientToSvg(ev);
      dragRefScale = camScale;
      dragOffsetX = sp[0] - toSvgX(curve[0]);
      dragStartSvgY = sp[1];
      dragStartValY = curve[1];
      dragging = 1;
    });
    handle2.addEventListener("mousedown", function (ev) {
      ev.preventDefault();
      cancelCurveAnim();
      var sp = clientToSvg(ev);
      dragRefScale = camScale;
      dragOffsetX = sp[0] - toSvgX(curve[2]);
      dragStartSvgY = sp[1];
      dragStartValY = curve[3];
      dragging = 2;
    });
    window.addEventListener("mousemove", function (ev) {
      if (!dragging) { return; }
      var pt = clientToNormalized(ev);
      if (dragging === 1) {
        curve[0] = pt[0];
        curve[1] = pt[1];
      } else {
        curve[2] = pt[0];
        curve[3] = pt[1];
      }
      renderCurve();
    });
    window.addEventListener("mouseup", function () {
      if (dragging) {
        dragging = null;
        dragOffsetX = 0;
        ensureCameraLoop(false);
      }
    });

    valInput.addEventListener("change", function () {
      var parts = valInput.value.split(/[,\s]+/).filter(function (s) { return s.length > 0; });
      if (parts.length !== 4) {
        valInput.value = fmtCurve(curve);
        return;
      }
      var parsed = [];
      for (var i = 0; i < 4; i++) {
        var n = parseFloat(parts[i]);
        if (isNaN(n) || !isFinite(n)) {
          valInput.value = fmtCurve(curve);
          return;
        }
        parsed.push(n);
      }
      animateCurveTo([
        round2(clamp(parsed[0], 0, 1)),
        round2(clamp(parsed[1], -2, 3)),
        round2(clamp(parsed[2], 0, 1)),
        round2(clamp(parsed[3], -2, 3))
      ], 240);
    });

    // Direction segmented buttons
    var dirBtns = panel.querySelectorAll(".graph-dir-btn");
    for (var di = 0; di < dirBtns.length; di++) {
      dirBtns[di].addEventListener("click", function () {
        direction = this.getAttribute("data-dir");
        for (var j = 0; j < dirBtns.length; j++) {
          dirBtns[j].classList.toggle("is-active", dirBtns[j] === this);
        }
        renderCurve();
      });
    }

    function applyCurrentCurve(overrideVals) {
      var vals = (overrideVals && overrideVals.length === 4) ? overrideVals.slice(0) : curve.slice(0);
      return global.MilUI.runAction("graph.applyCurve", {
        values: vals,
        direction: direction
      });
    }

    el("btn-graph-apply").addEventListener("click", function () { applyCurrentCurve(); });

    el("btn-graph-read").addEventListener("click", function () {
      global.MilUI.runAction("graph.readCurveFromSelection", {}, { skipRefresh: true }).then(function (res) {
        if (res && res.data && res.data.values) {
          animateCurveTo(res.data.values.slice(0), 240);
        }
      });
    });

    // Save current curve to pack
    el("btn-graph-star").addEventListener("click", function () {
      el("graph-save-row").classList.toggle("is-hidden");
      if (!el("graph-save-row").classList.contains("is-hidden")) {
        el("graph-save-name").focus();
      }
    });
    el("btn-graph-save-cancel").addEventListener("click", function () {
      el("graph-save-row").classList.add("is-hidden");
    });
    el("btn-graph-save-confirm").addEventListener("click", function () {
      var pack = getActivePack();
      global.MilUI.runAction("graph.savePreset", {
        packId: pack ? pack.id : "",
        name: el("graph-save-name").value,
        values: curve.slice(0)
      }, { skipRefresh: true }).then(function (res) {
        if (res && res.data) {
          store = res.data;
          el("graph-save-name").value = "";
          el("graph-save-row").classList.add("is-hidden");
          renderPacks();
        }
      });
    });

    // Pack management
    el("graph-pack-select").addEventListener("change", function () {
      var id = this.value;
      global.MilUI.runAction("graph.setActivePack", { packId: id }, { skipRefresh: true }).then(function (res) {
        if (res && res.data) {
          selectedPresetIdx = -1;
          store = res.data;
          renderPacks();
        }
      });
    });
    el("btn-pack-new").addEventListener("click", function () {
      el("graph-pack-new-row").classList.toggle("is-hidden");
      if (!el("graph-pack-new-row").classList.contains("is-hidden")) {
        el("graph-pack-name").focus();
      }
    });
    el("btn-pack-create-cancel").addEventListener("click", function () {
      el("graph-pack-new-row").classList.add("is-hidden");
    });
    el("btn-pack-create-confirm").addEventListener("click", function () {
      global.MilUI.runAction("graph.createPack", { name: el("graph-pack-name").value }, { skipRefresh: true }).then(function (res) {
        if (res && res.data) {
          store = res.data;
          el("graph-pack-name").value = "";
          el("graph-pack-new-row").classList.add("is-hidden");
          renderPacks();
        }
      });
    });
    el("btn-pack-import").addEventListener("click", function () {
      global.MilUI.runAction("graph.importPackJson", {}, { skipRefresh: true }).then(function (res) {
        if (res && res.data) {
          store = res.data;
          renderPacks();
        }
      });
    });
    el("btn-pack-export").addEventListener("click", function () {
      var pack = getActivePack();
      global.MilUI.runAction("graph.exportPackJson", { packId: pack ? pack.id : "" }, { skipRefresh: true });
    });
    el("btn-pack-delete").addEventListener("click", function () {
      var pack = getActivePack();
      if (!pack) { return; }
      global.MilUI.confirmDialog({
        title: "Delete Graph Pack",
        body: "Delete pack '" + pack.name + "' and all " + pack.presets.length + " saved curves?",
        confirmLabel: "Delete",
        danger: true
      }).then(function (ok) {
        if (!ok) { return; }
        global.MilUI.runAction("graph.deletePack", { packId: pack.id }, { skipRefresh: true }).then(function (res) {
          if (res && res.data) {
            store = res.data;
            renderPacks();
          }
        });
      });
    });

    function renderPacks() {
      var sel = el("graph-pack-select");
      var grid = el("graph-grid");
      sel.innerHTML = "";
      grid.innerHTML = "";

      for (var i = 0; i < store.packs.length; i++) {
        var pk = store.packs[i];
        var opt = document.createElement("option");
        opt.value = pk.id;
        opt.textContent = pk.name;
        if (pk.id === store.activePackId) { opt.selected = true; }
        sel.appendChild(opt);
      }

      var active = getActivePack();
      if (!active || !active.presets || !active.presets.length) {
        var empty = document.createElement("div");
        empty.className = "empty-state";
        empty.style.gridColumn = "1 / -1";
        empty.textContent = "No curves in this pack yet. Drag the handles and click the star button to save one.";
        grid.appendChild(empty);
        return;
      }

      for (var p = 0; p < active.presets.length; p++) {
        (function (preset, idx) {
          var tile = document.createElement("div");
          tile.className = "graph-tile" + (idx === selectedPresetIdx ? " is-selected" : "");
          tile.setAttribute("role", "button");
          tile.tabIndex = 0;
          tile.title = preset.name + " (" + fmtCurve(preset.values) + ")";

          var del = document.createElement("button");
          del.type = "button";
          del.className = "graph-tile-del";
          del.textContent = "×";
          del.title = "Delete curve";
          del.addEventListener("click", function (ev) {
            ev.stopPropagation();
            if (idx === selectedPresetIdx) { selectedPresetIdx = -1; }
            else if (idx < selectedPresetIdx) { selectedPresetIdx--; }
            global.MilUI.runAction("graph.deletePreset", { packId: active.id, index: idx }, { skipRefresh: true }).then(function (res) {
              if (res && res.data) {
                store = res.data;
                renderPacks();
              }
            });
          });

          var label = document.createElement("span");
          label.className = "graph-tile-label";
          label.textContent = preset.name;

          tile.appendChild(del);
          tile.appendChild(buildThumbSvg(preset.values));
          tile.appendChild(label);

          tile.addEventListener("click", function () {
            selectedPresetIdx = idx;
            animateCurveTo(preset.values.slice(0), 240);
            renderTileSelection();
          });
          tile.addEventListener("dblclick", function () {
            selectedPresetIdx = idx;
            animateCurveTo(preset.values.slice(0), 240);
            renderTileSelection();
            applyCurrentCurve(preset.values);
          });
          tile.addEventListener("keydown", function (ev) {
            if (ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              selectedPresetIdx = idx;
              animateCurveTo(preset.values.slice(0), 240);
              renderTileSelection();
            }
          });
          tile.addEventListener("contextmenu", function (ev) {
            ev.preventDefault();
            if (!global.MilFavorites) { return; }
            var favId = "graph_" + String(active.id) + "_" + String(preset.name).toLowerCase().replace(/[^a-z0-9]+/g, "_");
            var already = global.MilFavorites.hasId(favId);
            var menu = [
              {
                label: already ? "Update in Favorites" : "Add to Favorites",
                onClick: function () {
                  global.MilFavorites.addItem({
                    id: favId,
                    kind: "graph",
                    tag: "CURVE",
                    label: preset.name,
                    values: preset.values.slice(0),
                    direction: direction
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

          grid.appendChild(tile);
        }(active.presets[p], p));
      }
    }

    function renderTileSelection() {
      var tiles = el("graph-grid").querySelectorAll(".graph-tile");
      for (var t = 0; t < tiles.length; t++) {
        tiles[t].classList.toggle("is-selected", t === selectedPresetIdx);
      }
    }

    function loadPacks() {
      if (!global.MilBridge.hasCEP) {
        renderPacks();
        return;
      }
      global.MilBridge.invoke("graph.listPacks", {})
        .then(function (res) {
          if (res && res.data && res.data.packs) {
            store = res.data;
          }
          renderPacks();
        })
        .catch(function () {
          renderPacks();
        });
    }

    renderCurve();
    loadPacks();
  }

  global.MilUI.modules.graph = { init: init };
}(window));
