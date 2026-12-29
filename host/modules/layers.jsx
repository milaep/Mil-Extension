/*
 * Mil-Extension — Module 2: LAYERS (ES3)
 * - 9-Point Anchor Grid with position compensation
 * - Smart Precompose (individual or group, optional trim)
 * - Quick Create (Null, Adjustment, Solid, Camera)
 * - Sequence / Stagger Layers
 * - Trim & Fit to Comp
 */
if (typeof $.global.MilExt === "undefined" || !$.global.MilExt) {
    $.global.MilExt = {};
}

$.global.MilExt.layers = (function () {
    function hexToRgbArray(hexStr) {
        var clean = String(hexStr || "#0A0A0A").replace("#", "");
        if (clean.length === 3) {
            clean = clean.charAt(0) + clean.charAt(0) + clean.charAt(1) + clean.charAt(1) + clean.charAt(2) + clean.charAt(2);
        }
        if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
            return [0.04, 0.04, 0.04];
        }
        var r = parseInt(clean.substring(0, 2), 16) / 255;
        var g = parseInt(clean.substring(2, 4), 16) / 255;
        var b = parseInt(clean.substring(4, 6), 16) / 255;
        return [r, g, b];
    }

    function setAnchorPoint(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp);
        if (lg.error) { return lg.error; }

        var ax = MilExt.Utils.clamp(MilExt.Utils.parseFloatStrict(payload.x, 0.5), 0, 1);
        var ay = MilExt.Utils.clamp(MilExt.Utils.parseFloatStrict(payload.y, 0.5), 0, 1);
        var changed = 0;
        var warnings = [];

        MilExt.Undo.run("Set Anchor Point", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                if (lyr instanceof CameraLayer || lyr instanceof LightLayer) {
                    warnings.push("Skipped " + lyr.name + ": camera/light layers have no anchor grid.");
                    continue;
                }
                var tr = lyr.property("ADBE Transform Group");
                if (!tr) { continue; }
                var ap = tr.property("ADBE Anchor Point");
                var pos = tr.property("ADBE Position");
                if (!ap || !pos) { continue; }
                if (ap.numKeys > 0 || pos.numKeys > 0 || pos.dimensionsSeparated) {
                    warnings.push("Skipped " + lyr.name + ": Anchor/Position is keyframed or separated.");
                    continue;
                }
                if (typeof lyr.sourceRectAtTime !== "function") {
                    warnings.push("Skipped " + lyr.name + ": cannot read bounds.");
                    continue;
                }

                var rect = lyr.sourceRectAtTime(comp.time, false);
                if (!rect || (rect.width === 0 && rect.height === 0)) {
                    warnings.push("Skipped " + lyr.name + ": empty layer bounds.");
                    continue;
                }

                var oldAP = ap.value;
                var newX = rect.left + rect.width * ax;
                var newY = rect.top + rect.height * ay;
                var newAP = oldAP.length >= 3 ? [newX, newY, oldAP[2]] : [newX, newY];

                var dx = newX - oldAP[0];
                var dy = newY - oldAP[1];

                var sc = tr.property("ADBE Scale").value;
                var sx = (sc && sc.length >= 1) ? sc[0] / 100 : 1;
                var sy = (sc && sc.length >= 2) ? sc[1] / 100 : 1;
                var rotProp = lyr.threeDLayer ? tr.property("ADBE Rotate Z") : tr.property("ADBE Rotate Z");
                var rad = (rotProp ? rotProp.value : 0) * Math.PI / 180;
                var cosR = Math.cos(rad);
                var sinR = Math.sin(rad);

                var sdx = dx * sx;
                var sdy = dy * sy;
                var pdx = sdx * cosR - sdy * sinR;
                var pdy = sdx * sinR + sdy * cosR;

                var oldPos = pos.value;
                var newPos = oldPos.length >= 3 ? [oldPos[0] + pdx, oldPos[1] + pdy, oldPos[2]] : [oldPos[0] + pdx, oldPos[1] + pdy];

                ap.setValue(newAP);
                pos.setValue(newPos);
                changed++;
            }
        });

        if (changed === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", warnings.length ? warnings[0] : "Could not update anchor point.", "", warnings);
        }
        return MilExt.Result.ok("Updated anchor point on " + changed + " layer(s).", { changed: changed }, warnings);
    }

    function smartPrecompose(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp, { requireUnlocked: false });
        if (lg.error) { return lg.error; }

        var mode = (payload && payload.mode) ? payload.mode : "group";
        var trim = !payload || payload.trim !== false;
        var moveAttrs = !payload || payload.moveAllAttributes !== false;
        var baseName = MilExt.Utils.trim(payload && payload.name ? payload.name : "");
        var created = 0;
        var warnings = [];

        function trimPrecompToContents(precompLayer) {
            var pc = precompLayer.source;
            if (!pc || !(pc instanceof CompItem) || pc.numLayers === 0) { return; }
            var minIn = null;
            var maxOut = null;
            for (var li = 1; li <= pc.numLayers; li++) {
                var sub = pc.layer(li);
                if (minIn === null || sub.inPoint < minIn) { minIn = sub.inPoint; }
                if (maxOut === null || sub.outPoint > maxOut) { maxOut = sub.outPoint; }
            }
            if (minIn === null || maxOut === null || maxOut - minIn <= 0.0001) { return; }
            var newDur = maxOut - minIn;
            for (var li2 = 1; li2 <= pc.numLayers; li2++) {
                pc.layer(li2).startTime -= minIn;
            }
            pc.duration = newDur;
            precompLayer.startTime += minIn;
            precompLayer.inPoint = precompLayer.startTime;
            precompLayer.outPoint = precompLayer.startTime + newDur;
        }

        MilExt.Undo.run("Smart Precompose", function () {
            if (mode === "individual") {
                // Collect indices upfront because precompose modifies layer ordering.
                var targets = [];
                for (var i = 0; i < lg.layers.length; i++) {
                    targets.push(lg.layers[i]);
                }
                for (var t = 0; t < targets.length; t++) {
                    var lyr = targets[t];
                    var name = baseName
                        ? MilExt.Utils.findUniqueCompName(baseName + "_" + lyr.name)
                        : MilExt.Utils.findUniqueCompName(lyr.name + "_Precomp");
                    var pcLayer = comp.layers.precompose([lyr.index], name, moveAttrs);
                    if (trim) {
                        // precompose returns the newly created CompItem; find its layer in parent comp.
                        for (var k = 1; k <= comp.numLayers; k++) {
                            if (comp.layer(k).source === pcLayer) {
                                trimPrecompToContents(comp.layer(k));
                                break;
                            }
                        }
                    }
                    created++;
                }
            } else {
                var indices = [];
                for (var j = 0; j < lg.layers.length; j++) {
                    indices.push(lg.layers[j].index);
                }
                indices.sort(function (a, b) { return a - b; });
                var gName = MilExt.Utils.findUniqueCompName(baseName || (lg.layers[0].name + "_Precomp"));
                var effectiveMoveAttrs = indices.length > 1 ? true : moveAttrs;
                if (indices.length > 1 && !moveAttrs) {
                    warnings.push("Multi-layer precompose requires moving all attributes into the new comp.");
                }
                var grpComp = comp.layers.precompose(indices, gName, effectiveMoveAttrs);
                if (trim) {
                    for (var g = 1; g <= comp.numLayers; g++) {
                        if (comp.layer(g).source === grpComp) {
                            trimPrecompToContents(comp.layer(g));
                            break;
                        }
                    }
                }
                created = 1;
            }
        });

        return MilExt.Result.ok("Created " + created + " precomp(s).", { created: created }, warnings);
    }

    function quickCreate(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var kind = (payload && payload.kind) ? payload.kind : "null";

        var sel = comp.selectedLayers || [];
        var topLayer = sel.length ? sel[0] : null;
        var inT = topLayer ? topLayer.inPoint : 0;
        var outT = topLayer ? topLayer.outPoint : comp.duration;
        var dur = Math.max(outT - inT, 1 / comp.frameRate);

        var createdName = "";
        MilExt.Undo.run("Create " + kind, function () {
            var lyr = null;
            if (kind === "null") {
                lyr = comp.layers.addNull(dur);
                lyr.name = MilExt.Utils.findUniqueLayerName(comp, "CTRL_Null");
            } else if (kind === "adjustment") {
                lyr = comp.layers.addSolid([1, 1, 1], MilExt.Utils.findUniqueLayerName(comp, "ADJ_Layer"), comp.width, comp.height, comp.pixelAspect, dur);
                lyr.adjustmentLayer = true;
                var adjLabel = 5; // Default AE Lavender label for Adjustment Layers
                try {
                    if (app.preferences && typeof PREFType !== "undefined" &&
                        app.preferences.havePref("Label Preference Indices Section 5", "Adjustment Label Index 2", PREFType.PREF_Type_MACHINE_INDEPENDENT)) {
                        adjLabel = app.preferences.getPrefAsLong("Label Preference Indices Section 5", "Adjustment Label Index 2", PREFType.PREF_Type_MACHINE_INDEPENDENT);
                    }
                } catch (lblErr) {}
                try { lyr.label = adjLabel; } catch (lblSetErr) {}
            } else if (kind === "solid") {
                var rgb = hexToRgbArray(payload && payload.color ? payload.color : "#0A0A0A");
                lyr = comp.layers.addSolid(rgb, MilExt.Utils.findUniqueLayerName(comp, "Solid"), comp.width, comp.height, comp.pixelAspect, dur);
            } else if (kind === "camera") {
                lyr = comp.layers.addCamera(MilExt.Utils.findUniqueLayerName(comp, "Camera"), [comp.width / 2, comp.height / 2]);
            }
            if (lyr) {
                if (topLayer) {
                    lyr.moveBefore(topLayer);
                }
                lyr.startTime = inT;
                lyr.inPoint = inT;
                lyr.outPoint = inT + dur;
                createdName = lyr.name;
            }
        });

        if (!createdName) {
            return MilExt.Result.fail("INVALID_INPUT", "Unknown layer type: " + kind);
        }
        return MilExt.Result.ok("Created " + createdName + ".", { name: createdName });
    }

    function sequenceLayers(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp, { minCount: 2 });
        if (lg.error) { return lg.error; }

        var gapFrames = MilExt.Utils.parseFloatStrict(payload && payload.gapFrames, 0);
        var order = (payload && payload.order) ? payload.order : "selection";
        var list = lg.layers.slice(0);

        if (order === "topDown") {
            list.sort(function (a, b) { return a.index - b.index; });
        } else if (order === "bottomUp") {
            list.sort(function (a, b) { return b.index - a.index; });
        }

        var gapSec = gapFrames / comp.frameRate;
        var anchorStart = list[0].inPoint;

        MilExt.Undo.run("Sequence Layers", function () {
            var cursor = anchorStart;
            for (var i = 0; i < list.length; i++) {
                var lyr = list[i];
                var dur = lyr.outPoint - lyr.inPoint;
                var delta = cursor - lyr.inPoint;
                lyr.startTime += delta;
                cursor = lyr.inPoint + dur + gapSec;
            }
        });

        return MilExt.Result.ok("Sequenced " + list.length + " layers (" + gapFrames + "f gap).", { count: list.length });
    }

    function trimOrFit(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp);
        if (lg.error) { return lg.error; }

        var action = (payload && payload.action) ? payload.action : "workArea";
        var count = 0;
        var warnings = [];

        MilExt.Undo.run("Trim / Fit Layers", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                if (action === "workArea") {
                    lyr.inPoint = comp.workAreaStart;
                    lyr.outPoint = comp.workAreaStart + comp.workAreaDuration;
                    count++;
                } else if (action === "comp") {
                    lyr.inPoint = 0;
                    lyr.outPoint = comp.duration;
                    count++;
                } else if (action === "ctiIn") {
                    if (comp.time < lyr.outPoint) {
                        lyr.inPoint = comp.time;
                        count++;
                    } else {
                        warnings.push("Skipped " + lyr.name + ": CTI is past outPoint.");
                    }
                } else if (action === "ctiOut") {
                    if (comp.time > lyr.inPoint) {
                        lyr.outPoint = comp.time;
                        count++;
                    } else {
                        warnings.push("Skipped " + lyr.name + ": CTI is before inPoint.");
                    }
                } else if (action === "fitWidth" || action === "fitHeight" || action === "fitFill") {
                    if (!(lyr instanceof AVLayer) || !lyr.width || !lyr.height) {
                        warnings.push("Skipped " + lyr.name + ": layer has no pixel dimensions.");
                        continue;
                    }
                    var scProp = lyr.property("ADBE Transform Group").property("ADBE Scale");
                    if (scProp.numKeys > 0) {
                        warnings.push("Skipped " + lyr.name + ": Scale is keyframed.");
                        continue;
                    }
                    var rw = (comp.width / lyr.width) * 100;
                    var rh = (comp.height / lyr.height) * 100;
                    var s = action === "fitWidth" ? rw : action === "fitHeight" ? rh : Math.max(rw, rh);
                    scProp.setValue(lyr.threeDLayer ? [s, s, s] : [s, s]);
                    count++;
                }
            }
        });

        if (count === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", warnings.length ? warnings[0] : "No layers updated.", "", warnings);
        }
        return MilExt.Result.ok("Updated " + count + " layer(s) (" + action + ").", { count: count }, warnings);
    }

    function isNear(a, b) {
        return Math.abs(a - b) < 0.01;
    }

    function precompHasNonDefaultTransform(lyr, comp, subComp) {
        if (lyr.parent) { return true; }
        var tr = lyr.property("ADBE Transform Group");
        if (!tr) { return false; }
        var ap = tr.property("ADBE Anchor Point");
        var pos = tr.property("ADBE Position");
        var sc = tr.property("ADBE Scale");
        var rz = tr.property("ADBE Rotate Z");
        if ((ap && ap.numKeys > 0) || (pos && (pos.numKeys > 0 || pos.dimensionsSeparated)) ||
            (sc && sc.numKeys > 0) || (rz && rz.numKeys > 0)) {
            return true;
        }
        if (ap && (!isNear(ap.value[0], subComp.width / 2) || !isNear(ap.value[1], subComp.height / 2))) { return true; }
        if (pos && (!isNear(pos.value[0], comp.width / 2) || !isNear(pos.value[1], comp.height / 2))) { return true; }
        if (sc && (!isNear(sc.value[0], 100) || !isNear(sc.value[1], 100))) { return true; }
        if (rz && !isNear(rz.value, 0)) { return true; }
        return false;
    }

    function unPrecompose() {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp, { requireUnlocked: false });
        if (lg.error) { return lg.error; }

        var targets = [];
        var i;
        for (i = 0; i < lg.layers.length; i++) {
            targets.push(lg.layers[i]);
        }

        var unprecomped = 0;
        var extractedTotal = 0;
        var warnings = [];

        MilExt.Undo.run("Un-Precompose", function () {
            for (var t = 0; t < targets.length; t++) {
                var pc = targets[t];
                if (!(pc instanceof AVLayer) || !pc.source || !(pc.source instanceof CompItem)) {
                    warnings.push("Skipped " + pc.name + ": not a precomp layer.");
                    continue;
                }
                if (pc.locked) {
                    warnings.push("Skipped " + pc.name + ": layer is locked.");
                    continue;
                }
                var subComp = pc.source;
                if (subComp.numLayers === 0) {
                    warnings.push("Skipped " + pc.name + ": precomp is empty.");
                    continue;
                }

                if (pc.timeRemapEnabled) {
                    warnings.push(pc.name + " had Time Remap enabled; extracted layers use un-remapped timing.");
                }
                var fxParade = pc.property("ADBE Effect Parade");
                if (fxParade && fxParade.numProperties > 0) {
                    warnings.push(pc.name + " had " + fxParade.numProperties + " effect(s) on the precomp layer (not flattened).");
                }
                var maskParade = pc.property("ADBE Mask Parade");
                if (maskParade && maskParade.numProperties > 0) {
                    warnings.push(pc.name + " had " + maskParade.numProperties + " mask(s) on the precomp layer (not flattened).");
                }

                var offset = pc.startTime;
                var trimIn = pc.inPoint;
                var trimOut = pc.outPoint;
                var needsNull = precompHasNonDefaultTransform(pc, comp, subComp);
                var pcTr = pc.property("ADBE Transform Group");

                // Snapshot internal parenting & lock state before copying.
                var meta = {};
                var subCount = subComp.numLayers;
                var sIdx;
                for (sIdx = 1; sIdx <= subCount; sIdx++) {
                    var sl = subComp.layer(sIdx);
                    meta[sIdx] = {
                        parentIdx: sl.parent ? sl.parent.index : 0,
                        wasLocked: !!sl.locked
                    };
                }

                // Copy bottom-to-top so copied layers land at the top of comp in exact order.
                var copiedByIdx = {};
                var copiedOrdered = [];
                for (sIdx = subCount; sIdx >= 1; sIdx--) {
                    var srcLayer = subComp.layer(sIdx);
                    try {
                        srcLayer.copyToComp(comp);
                        var newLyr = comp.layer(1);
                        copiedByIdx[sIdx] = newLyr;
                    } catch (copyErr) {
                        warnings.push("Failed copying " + srcLayer.name + ": " + copyErr.message);
                    }
                }

                for (sIdx = 1; sIdx <= subCount; sIdx++) {
                    if (copiedByIdx[sIdx]) {
                        copiedOrdered.push({ subIdx: sIdx, layer: copiedByIdx[sIdx] });
                    }
                }
                if (!copiedOrdered.length) {
                    warnings.push("Could not extract any layers from " + pc.name + ".");
                    continue;
                }

                // Temporarily unlock extracted layers so we can shift timing, move, and re-parent.
                var k;
                for (k = 0; k < copiedOrdered.length; k++) {
                    try { copiedOrdered[k].layer.locked = false; } catch (uErr) {}
                }

                // Re-place extracted stack right above the original precomp layer in exact order.
                for (k = 0; k < copiedOrdered.length; k++) {
                    try { copiedOrdered[k].layer.moveBefore(pc); } catch (mErr) {}
                }

                // Optional transform null if precomp layer itself was moved/scaled/rotated/parented.
                var ctrlNull = null;
                if (needsNull && pcTr) {
                    var hasAnimatedTransform = (
                        (pcTr.property("ADBE Anchor Point") && pcTr.property("ADBE Anchor Point").numKeys > 0) ||
                        (pcTr.property("ADBE Position") && (pcTr.property("ADBE Position").numKeys > 0 || pcTr.property("ADBE Position").dimensionsSeparated)) ||
                        (pcTr.property("ADBE Scale") && pcTr.property("ADBE Scale").numKeys > 0) ||
                        (pcTr.property("ADBE Rotate Z") && pcTr.property("ADBE Rotate Z").numKeys > 0)
                    );
                    if (hasAnimatedTransform) {
                        warnings.push(pc.name + " has animated/separated transform; created null uses current-time values.");
                    }
                    ctrlNull = comp.layers.addNull(Math.max(trimOut - trimIn, 1 / comp.frameRate));
                    ctrlNull.name = MilExt.Utils.findUniqueLayerName(comp, "CTRL_" + pc.name);
                    ctrlNull.startTime = trimIn;
                    ctrlNull.inPoint = trimIn;
                    ctrlNull.outPoint = trimOut;
                    ctrlNull.moveBefore(copiedOrdered[0].layer);
                    if (pc.threeDLayer) { ctrlNull.threeDLayer = true; }

                    var nTr = ctrlNull.property("ADBE Transform Group");
                    try {
                        var apSrc = pcTr.property("ADBE Anchor Point").value;
                        nTr.property("ADBE Anchor Point").setValue(apSrc);
                    } catch (eAp) {}
                    try {
                        var posSrc = pcTr.property("ADBE Position").value;
                        nTr.property("ADBE Position").setValue(posSrc);
                    } catch (ePos) {}
                    try {
                        var scSrc = pcTr.property("ADBE Scale").value;
                        nTr.property("ADBE Scale").setValue(scSrc);
                    } catch (eSc) {}
                    try {
                        var rzSrc = pcTr.property("ADBE Rotate Z").value;
                        nTr.property("ADBE Rotate Z").setValue(rzSrc);
                    } catch (eRz) {}
                    if (pc.parent) {
                        try { ctrlNull.parent = pc.parent; } catch (ePar) {}
                    }
                }

                // Shift timing, trim to precomp window, restore internal parenting, and restore locks.
                for (k = 0; k < copiedOrdered.length; k++) {
                    var entry = copiedOrdered[k];
                    var cl = entry.layer;
                    var info = meta[entry.subIdx];
                    try {
                        cl.startTime += offset;
                        if (cl.inPoint < trimIn && cl.outPoint > trimIn) {
                            cl.inPoint = trimIn;
                        }
                        if (cl.outPoint > trimOut && cl.inPoint < trimOut) {
                            cl.outPoint = trimOut;
                        }
                    } catch (tErr) {}

                    if (info.parentIdx > 0 && copiedByIdx[info.parentIdx]) {
                        try { cl.parent = copiedByIdx[info.parentIdx]; } catch (pErr) {}
                    } else if (ctrlNull) {
                        try { cl.parent = ctrlNull; } catch (nErr) {}
                    }

                    // Select extracted layers so user sees them immediately.
                    try { cl.selected = true; } catch (sErr) {}
                    if (info.wasLocked) {
                        try { cl.locked = true; } catch (lErr) {}
                    }
                    extractedTotal++;
                }

                // Remove precomp layer from parent comp (keep source CompItem safely in Project panel).
                pc.remove();
                unprecomped++;
            }
        });

        if (unprecomped === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", warnings.length ? warnings[0] : "Select a precomp layer to un-precompose.", "", warnings);
        }
        return MilExt.Result.ok(
            "Un-precomposed " + unprecomped + " precomp(s) (" + extractedTotal + " layer(s) extracted).",
            { unprecomped: unprecomped, extracted: extractedTotal },
            warnings
        );
    }

    return {
        setAnchorPoint: setAnchorPoint,
        smartPrecompose: smartPrecompose,
        unPrecompose: unPrecompose,
        quickCreate: quickCreate,
        sequenceLayers: sequenceLayers,
        trimOrFit: trimOrFit
    };
}());
