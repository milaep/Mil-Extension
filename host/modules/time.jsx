/*
 * Mil-Extension — Module 1: TIME (ES3)
 * - Graph-preserving Keyframe Stretch (Speed & Value graph invariant)
 * - Easing Presets & custom influence
 * - Time Remap, Freeze Frame, BPM/Interval Markers, Split at CTI/Markers
 */
if (typeof $.global.MilExt === "undefined" || !$.global.MilExt) {
    $.global.MilExt = {};
}

$.global.MilExt.time = (function () {
    var MIN_TIME_EPS = 0.0001;

    function isSpatialProperty(prop) {
        if (!prop || !prop.isSpatial) { return false; }
        var vt = prop.propertyValueType;
        return vt === PropertyValueType.TwoD_SPATIAL || vt === PropertyValueType.ThreeD_SPATIAL;
    }

    function isStretchableProperty(prop) {
        if (!prop || prop.propertyType !== PropertyType.PROPERTY) { return false; }
        if (prop.dimensionsSeparated) { return false; }
        if (!prop.numKeys || prop.numKeys < 2) { return false; }
        var vt = prop.propertyValueType;
        if (vt === PropertyValueType.NO_VALUE || vt === PropertyValueType.CUSTOM_VALUE) {
            return false;
        }
        // Skip Time Remapping when disabled (hidden) on the layer.
        if (prop.matchName === "ADBE Time Remapping") {
            var owner = getLayerOfProperty(prop);
            if (owner && owner.timeRemapEnabled === false) {
                return false;
            }
        }
        return true;
    }

    function collectAnimatedProperties(group, outList, seenIds) {
        if (!group || !group.numProperties) { return; }
        for (var i = 1; i <= group.numProperties; i++) {
            var child = group.property(i);
            if (!child) { continue; }
            if (child.propertyType === PropertyType.PROPERTY) {
                if (isStretchableProperty(child)) {
                    outList.push(child);
                }
            } else if (child.propertyType === PropertyType.INDEXED_GROUP || child.propertyType === PropertyType.NAMED_GROUP) {
                collectAnimatedProperties(child, outList, seenIds);
            }
        }
    }

    function getLayerOfProperty(prop) {
        var cur = prop;
        while (cur && cur.parentProperty) {
            cur = cur.parentProperty;
        }
        return cur;
    }

    function getTargetPropItems(comp, scope) {
        var items = [];
        var seenKey = {};
        var warnings = [];

        function pushProp(prop, layer, keyIndices) {
            var path = layer.index + "::" + prop.matchName + "::" + prop.name + "::" + prop.propertyDepth;
            // Use property hierarchy path to avoid duplicates when parent + child selected.
            var chain = [];
            var c = prop;
            while (c && c.parentProperty) {
                chain.push(c.propertyIndex !== undefined ? c.propertyIndex : c.name);
                c = c.parentProperty;
            }
            path = layer.index + "::" + chain.join("/");
            if (seenKey[path]) { return; }
            seenKey[path] = true;
            items.push({
                prop: prop,
                layer: layer,
                keyIndices: keyIndices
            });
        }

        // First try explicitly selected properties if scope is "selected" or unspecified.
        var selProps = comp.selectedProperties || [];
        var foundSelectedKeys = false;
        var i, j, p, lyr, idxs;

        if (scope === "selected") {
            for (i = 0; i < selProps.length; i++) {
                p = selProps[i];
                if (!isStretchableProperty(p)) { continue; }
                lyr = getLayerOfProperty(p);
                if (!lyr || lyr.locked) {
                    if (lyr && lyr.locked) {
                        warnings.push("Skipped locked layer: " + lyr.name);
                    }
                    continue;
                }
                if (p.selectedKeys && p.selectedKeys.length >= 2) {
                    idxs = [];
                    for (j = 0; j < p.selectedKeys.length; j++) {
                        idxs.push(p.selectedKeys[j]);
                    }
                    idxs.sort(function (a, b) { return a - b; });
                    pushProp(p, lyr, idxs);
                    foundSelectedKeys = true;
                }
            }
            if (foundSelectedKeys) {
                return { items: items, warnings: warnings, usedMode: "selected" };
            }
        }

        // Otherwise check selected properties' full key list (if user selected props without keys).
        if (scope !== "selectedOnly") {
            for (i = 0; i < selProps.length; i++) {
                p = selProps[i];
                if (!isStretchableProperty(p)) { continue; }
                lyr = getLayerOfProperty(p);
                if (!lyr || lyr.locked) { continue; }
                idxs = [];
                for (j = 1; j <= p.numKeys; j++) {
                    idxs.push(j);
                }
                pushProp(p, lyr, idxs);
            }
        }

        if (items.length > 0) {
            return { items: items, warnings: warnings, usedMode: "allOnProps" };
        }

        // Fall back to all animated properties across selected layers.
        var selLayers = comp.selectedLayers || [];
        for (i = 0; i < selLayers.length; i++) {
            lyr = selLayers[i];
            if (lyr.locked) {
                warnings.push("Skipped locked layer: " + lyr.name);
                continue;
            }
            var foundProps = [];
            collectAnimatedProperties(lyr, foundProps, {});
            for (j = 0; j < foundProps.length; j++) {
                p = foundProps[j];
                idxs = [];
                for (var k = 1; k <= p.numKeys; k++) {
                    idxs.push(k);
                }
                pushProp(p, lyr, idxs);
            }
        }

        return { items: items, warnings: warnings, usedMode: "allOnLayers" };
    }

    function cloneEaseArray(arr) {
        if (!arr || !arr.length) { return []; }
        var out = [];
        for (var i = 0; i < arr.length; i++) {
            out.push({
                speed: arr[i].speed,
                influence: arr[i].influence
            });
        }
        return out;
    }

    function cloneVector(v) {
        if (!v || !v.length) { return v; }
        var out = [];
        for (var i = 0; i < v.length; i++) {
            out.push(v[i]);
        }
        return out;
    }

    function snapshotKey(prop, keyIdx, hasLabel) {
        var spatial = isSpatialProperty(prop);
        var inEase = [];
        var outEase = [];
        try {
            inEase = cloneEaseArray(prop.keyInTemporalEase(keyIdx));
            outEase = cloneEaseArray(prop.keyOutTemporalEase(keyIdx));
        } catch (easeErr) {
            inEase = [];
            outEase = [];
        }

        var snap = {
            origIndex: keyIdx,
            time: prop.keyTime(keyIdx),
            value: prop.keyValue(keyIdx),
            inType: prop.keyInInterpolationType(keyIdx),
            outType: prop.keyOutInterpolationType(keyIdx),
            inEase: inEase,
            outEase: outEase,
            temporalContinuous: false,
            temporalAutoBezier: false,
            isSpatial: spatial,
            inSpatialTangent: null,
            outSpatialTangent: null,
            spatialContinuous: false,
            spatialAutoBezier: false,
            roving: false,
            label: null
        };

        try { snap.temporalContinuous = prop.keyTemporalContinuous(keyIdx); } catch (e1) {}
        try { snap.temporalAutoBezier = prop.keyTemporalAutoBezier(keyIdx); } catch (e2) {}

        if (spatial) {
            try { snap.inSpatialTangent = cloneVector(prop.keyInSpatialTangent(keyIdx)); } catch (e3) {}
            try { snap.outSpatialTangent = cloneVector(prop.keyOutSpatialTangent(keyIdx)); } catch (e4) {}
            try { snap.spatialContinuous = prop.keySpatialContinuous(keyIdx); } catch (e5) {}
            try { snap.spatialAutoBezier = prop.keySpatialAutoBezier(keyIdx); } catch (e6) {}
            try { snap.roving = prop.keyRoving(keyIdx); } catch (e7) {}
        }

        if (hasLabel) {
            try { snap.label = prop.keyLabel(keyIdx); } catch (e8) {}
        }

        return snap;
    }

    function scaleEaseArray(easeArr, factor) {
        var out = [];
        for (var i = 0; i < easeArr.length; i++) {
            var newSpeed = easeArr[i].speed / factor;
            if (!isFinite(newSpeed)) { newSpeed = 0; }
            var inf = MilExt.Utils.clamp(easeArr[i].influence, 0.1, 100.0);
            out.push(new KeyframeEase(newSpeed, inf));
        }
        return out;
    }

    function applyStretchToProperty(item, factor, mapTimeFn, snapToFrames, fps) {
        var prop = item.prop;
        var keyIndices = item.keyIndices;
        if (!keyIndices || keyIndices.length < 2) {
            return { ok: false, warning: "Skipped " + prop.name + ": fewer than 2 keyframes." };
        }

        var hasLabel = MilExt.Utils.supportsKeyLabel(prop);
        var snaps = [];
        var i, j, idx;

        for (i = 0; i < keyIndices.length; i++) {
            snaps.push(snapshotKey(prop, keyIndices[i], hasLabel));
        }

        // Compute new target timestamps.
        for (i = 0; i < snaps.length; i++) {
            var nt = mapTimeFn(snaps[i].time);
            if (snapToFrames && fps > 0) {
                nt = Math.round(nt * fps) / fps;
            }
            snaps[i].newTime = nt;
        }

        // Guard: detect collapsing targeted keys.
        var sortedNew = snaps.slice(0).sort(function (a, b) { return a.newTime - b.newTime; });
        for (i = 1; i < sortedNew.length; i++) {
            if (Math.abs(sortedNew[i].newTime - sortedNew[i - 1].newTime) < MIN_TIME_EPS) {
                return {
                    ok: false,
                    warning: "Skipped " + prop.name + ": stretched keys would collapse onto the same frame."
                };
            }
        }

        // Guard: detect collisions with non-targeted keys on the same property.
        var targetedMap = {};
        for (i = 0; i < keyIndices.length; i++) {
            targetedMap[keyIndices[i]] = true;
        }
        for (i = 1; i <= prop.numKeys; i++) {
            if (targetedMap[i]) { continue; }
            var fixedT = prop.keyTime(i);
            for (j = 0; j < snaps.length; j++) {
                if (Math.abs(fixedT - snaps[j].newTime) < MIN_TIME_EPS) {
                    return {
                        ok: false,
                        warning: "Skipped " + prop.name + ": target time collides with an unselected keyframe."
                    };
                }
            }
        }

        // Insert all NEW keys FIRST so numKeys never hits 0 (deleting all keys on
        // ADBE Time Remapping auto-disables timeRemapEnabled and hides the property!).
        var oldTargetedTimes = [];
        var newTimes = [];
        for (i = 0; i < snaps.length; i++) {
            oldTargetedTimes.push(snaps[i].time);
            newTimes.push(snaps[i].newTime);
            prop.setValueAtTime(snaps[i].newTime, snaps[i].value);
        }

        // Now remove old targeted keys whose timestamps are NOT reused by any new key.
        function matchesAnyTime(t, list) {
            for (var m = 0; m < list.length; m++) {
                if (Math.abs(t - list[m]) < MIN_TIME_EPS) { return true; }
            }
            return false;
        }
        for (i = prop.numKeys; i >= 1; i--) {
            var curT = prop.keyTime(i);
            if (matchesAnyTime(curT, oldTargetedTimes) && !matchesAnyTime(curT, newTimes)) {
                prop.removeKey(i);
            }
        }

        // Restore interpolation, inverse-scaled speed ease, spatial tangents, labels, and selection.
        for (i = 0; i < snaps.length; i++) {
            var s = snaps[i];
            idx = prop.nearestKeyIndex(s.newTime);
            if (!idx || idx < 1 || idx > prop.numKeys) { continue; }

            // Restore temporal ease first (note: AE's setTemporalEaseAtKey forces BOTH sides to BEZIER),
            // then re-apply exact original inType/outType so half-linear (<, >) and HOLD icons stay identical.
            var needsEase = (
                s.inType === KeyframeInterpolationType.BEZIER ||
                s.outType === KeyframeInterpolationType.BEZIER
            );
            var bothBezier = (
                s.inType === KeyframeInterpolationType.BEZIER &&
                s.outType === KeyframeInterpolationType.BEZIER
            );

            try {
                prop.setInterpolationTypeAtKey(idx, s.inType, s.outType);
            } catch (interpErr) {}

            if (needsEase && s.inEase.length > 0 && s.outEase.length > 0 && !s.temporalAutoBezier) {
                try {
                    var newInEase = scaleEaseArray(s.inEase, factor);
                    var newOutEase = scaleEaseArray(s.outEase, factor);
                    prop.setTemporalEaseAtKey(idx, newInEase, newOutEase);
                } catch (teErr) {}
                // Restore non-BEZIER side (LINEAR / HOLD) overwritten by setTemporalEaseAtKey.
                if (!bothBezier) {
                    try {
                        prop.setInterpolationTypeAtKey(idx, s.inType, s.outType);
                    } catch (interpErr2) {}
                }
            }

            if (bothBezier) {
                try {
                    if (s.temporalAutoBezier) {
                        prop.setTemporalAutoBezierAtKey(idx, true);
                    } else {
                        prop.setTemporalAutoBezierAtKey(idx, false);
                        prop.setTemporalContinuousAtKey(idx, !!s.temporalContinuous);
                    }
                } catch (flagErr) {}
            }

            // Spatial tangents are geometric path offsets, unchanged by time stretch.
            if (s.isSpatial) {
                try {
                    if (s.inSpatialTangent && s.outSpatialTangent) {
                        prop.setSpatialTangentsAtKey(idx, s.inSpatialTangent, s.outSpatialTangent);
                    }
                    if (s.spatialAutoBezier) {
                        prop.setSpatialAutoBezierAtKey(idx, true);
                    } else {
                        prop.setSpatialAutoBezierAtKey(idx, false);
                        prop.setSpatialContinuousAtKey(idx, !!s.spatialContinuous);
                    }
                    if (idx > 1 && idx < prop.numKeys) {
                        prop.setRovingAtKey(idx, !!s.roving);
                    }
                } catch (spErr) {}
            }

            if (hasLabel && s.label !== null) {
                try { prop.setLabelAtKey(idx, s.label); } catch (lblErr) {}
            }

            try { prop.setSelectedAtKey(idx, true); } catch (selErr) {}
        }

        return { ok: true, count: snaps.length };
    }

    function computeSpan(items) {
        var minT = null;
        var maxT = null;
        for (var i = 0; i < items.length; i++) {
            var p = items[i].prop;
            var idxs = items[i].keyIndices;
            for (var j = 0; j < idxs.length; j++) {
                var t = p.keyTime(idxs[j]);
                if (minT === null || t < minT) { minT = t; }
                if (maxT === null || t > maxT) { maxT = t; }
            }
        }
        return { minT: minT, maxT: maxT, duration: (minT !== null && maxT !== null) ? (maxT - minT) : 0 };
    }

    function resolveTargetRange(mode, srcMin, srcMax, comp, layer, payload) {
        var srcDur = srcMax - srcMin;
        if (srcDur < MIN_TIME_EPS) {
            return { error: "Selected keyframes have zero duration." };
        }

        var tStart = srcMin;
        var tEnd = srcMax;
        var anchor = payload.anchor || "start";

        if (mode === "layer") {
            if (!layer) {
                return { error: "No layer context for clip stretch." };
            }
            tStart = layer.inPoint;
            tEnd = layer.outPoint;
        } else if (mode === "workArea") {
            tStart = comp.workAreaStart;
            tEnd = comp.workAreaStart + comp.workAreaDuration;
        } else if (mode === "comp") {
            tStart = 0;
            tEnd = comp.duration;
        } else if (mode === "customDuration") {
            var rawDur = MilExt.Utils.parseFloatStrict(payload.duration, NaN);
            if (isNaN(rawDur) || rawDur <= 0) {
                return { error: "Enter a custom duration greater than 0." };
            }
            var newDur = payload.unit === "frames" ? (rawDur / comp.frameRate) : rawDur;
            if (anchor === "cti") {
                tStart = comp.time;
                tEnd = comp.time + newDur;
            } else if (anchor === "end") {
                tEnd = srcMax;
                tStart = srcMax - newDur;
            } else if (anchor === "center") {
                var mid = (srcMin + srcMax) * 0.5;
                tStart = mid - newDur * 0.5;
                tEnd = mid + newDur * 0.5;
            } else {
                tStart = srcMin;
                tEnd = srcMin + newDur;
            }
        } else if (mode === "scale") {
            var pct = MilExt.Utils.parseFloatStrict(payload.percent, NaN);
            if (isNaN(pct) || pct <= 0) {
                return { error: "Enter a scale percentage greater than 0." };
            }
            var factor = pct / 100.0;
            var scaledDur = srcDur * factor;
            if (anchor === "cti") {
                var a = comp.time;
                tStart = a + (srcMin - a) * factor;
                tEnd = a + (srcMax - a) * factor;
            } else if (anchor === "end") {
                tEnd = srcMax;
                tStart = srcMax - scaledDur;
            } else if (anchor === "center") {
                var center = (srcMin + srcMax) * 0.5;
                tStart = center - scaledDur * 0.5;
                tEnd = center + scaledDur * 0.5;
            } else {
                tStart = srcMin;
                tEnd = srcMin + scaledDur;
            }
        } else {
            return { error: "Unknown stretch target mode: " + mode };
        }

        var targetDur = tEnd - tStart;
        if (targetDur < MIN_TIME_EPS) {
            return { error: "Target duration is too short to preserve keyframes." };
        }

        return {
            srcMin: srcMin,
            targetStart: tStart,
            targetEnd: tEnd,
            factor: targetDur / srcDur
        };
    }

    function executeStretch(comp, items, payload) {
        var mode = payload.mode || "layer";
        var timingMode = payload.timingMode || "group";
        var snapToFrames = !!payload.snapToFrames;
        var warnings = [];
        var stretchedProps = 0;
        var stretchedKeys = 0;
        var lastFactor = 1;
        var i, j;

        function runGroup(groupItems, layerRef) {
            var span = computeSpan(groupItems);
            if (span.duration < MIN_TIME_EPS) {
                warnings.push("Skipped group: keyframes share the same timestamp.");
                return;
            }
            var range = resolveTargetRange(mode, span.minT, span.maxT, comp, layerRef, payload);
            if (range.error) {
                warnings.push(range.error);
                return;
            }
            lastFactor = range.factor;
            var mapper = function (t) {
                return range.targetStart + (t - range.srcMin) * range.factor;
            };
            for (var x = 0; x < groupItems.length; x++) {
                var res = applyStretchToProperty(groupItems[x], range.factor, mapper, snapToFrames, comp.frameRate);
                if (res.ok) {
                    stretchedProps++;
                    stretchedKeys += res.count;
                } else if (res.warning) {
                    warnings.push(res.warning);
                }
            }
        }

        if (timingMode === "property") {
            for (i = 0; i < items.length; i++) {
                runGroup([items[i]], items[i].layer);
            }
        } else if (mode === "layer") {
            // Group by layer so multi-layer clip stretch keeps every layer's preset synced to its own in/out.
            var byLayer = {};
            var order = [];
            for (i = 0; i < items.length; i++) {
                var key = String(items[i].layer.index);
                if (!byLayer[key]) {
                    byLayer[key] = { layer: items[i].layer, list: [] };
                    order.push(key);
                }
                byLayer[key].list.push(items[i]);
            }
            for (j = 0; j < order.length; j++) {
                var bucket = byLayer[order[j]];
                runGroup(bucket.list, bucket.layer);
            }
        } else {
            runGroup(items, items[0].layer);
        }

        return {
            stretchedProps: stretchedProps,
            stretchedKeys: stretchedKeys,
            lastFactor: lastFactor,
            warnings: warnings
        };
    }

    function stretchKeyframes(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var opts = payload || {};

        var collected = getTargetPropItems(comp, opts.scope || "selected");
        if (!collected.items.length) {
            return MilExt.Result.fail(
                "NO_SELECTION",
                "No animated properties with 2+ keyframes found. Select keyframes, properties, or layers first.",
                "",
                collected.warnings
            );
        }

        var outcome = MilExt.Undo.run("Stretch Keyframes", function () {
            return executeStretch(comp, collected.items, opts);
        });

        var allWarnings = collected.warnings.concat(outcome.warnings);
        if (outcome.stretchedProps === 0) {
            return MilExt.Result.fail(
                "INVALID_SELECTION",
                allWarnings.length ? allWarnings[0] : "No keyframes could be stretched.",
                "",
                allWarnings
            );
        }

        var ratioStr = MilExt.Utils.roundTo(outcome.lastFactor, 2) + "x";
        return MilExt.Result.ok(
            "Stretched " + outcome.stretchedKeys + " keyframe(s) across " + outcome.stretchedProps + " propert" + (outcome.stretchedProps === 1 ? "y" : "ies") + " (" + ratioStr + ").",
            {
                stretchedProps: outcome.stretchedProps,
                stretchedKeys: outcome.stretchedKeys,
                factor: outcome.lastFactor,
                usedMode: collected.usedMode
            },
            allWarnings
        );
    }

    // Internal helper reusable by Module 5 (Presets) right after applying .ffx presets.
    function stretchLayerAllKeyframes(comp, layer, mode) {
        if (!layer || layer.locked) { return { stretchedProps: 0, stretchedKeys: 0, warnings: [] }; }
        var found = [];
        collectAnimatedProperties(layer, found, {});
        if (!found.length) { return { stretchedProps: 0, stretchedKeys: 0, warnings: [] }; }
        var items = [];
        for (var i = 0; i < found.length; i++) {
            var idxs = [];
            for (var k = 1; k <= found[i].numKeys; k++) {
                idxs.push(k);
            }
            items.push({ prop: found[i], layer: layer, keyIndices: idxs });
        }
        return executeStretch(comp, items, {
            mode: mode || "layer",
            timingMode: "group",
            snapToFrames: false
        });
    }

    function applyEasingPreset(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var opts = payload || {};
        var preset = opts.preset || "custom";

        var map = {
            smooth: { inInf: 65, outInf: 65, type: "bezier" },
            snapOut: { inInf: 85, outInf: 15, type: "bezier" },
            whipIn: { inInf: 15, outInf: 85, type: "bezier" },
            heavy: { inInf: 88, outInf: 88, type: "bezier" },
            linear: { type: "linear" },
            hold: { type: "hold" }
        };

        var cfg = map[preset] || {
            inInf: MilExt.Utils.clamp(MilExt.Utils.parseFloatStrict(opts.inInfluence, 70), 0.1, 100),
            outInf: MilExt.Utils.clamp(MilExt.Utils.parseFloatStrict(opts.outInfluence, 70), 0.1, 100),
            type: "bezier"
        };

        var selProps = comp.selectedProperties || [];
        var applied = 0;
        var propCount = 0;
        var warnings = [];

        MilExt.Undo.run("Apply Easing Preset", function () {
            for (var i = 0; i < selProps.length; i++) {
                var p = selProps[i];
                if (!p || p.propertyType !== PropertyType.PROPERTY || !p.selectedKeys || !p.selectedKeys.length) {
                    continue;
                }
                var lyr = getLayerOfProperty(p);
                if (lyr && lyr.locked) {
                    warnings.push("Skipped locked layer: " + lyr.name);
                    continue;
                }
                var propTouched = false;
                for (var j = 0; j < p.selectedKeys.length; j++) {
                    var k = p.selectedKeys[j];
                    try {
                        if (cfg.type === "linear") {
                            p.setInterpolationTypeAtKey(k, KeyframeInterpolationType.LINEAR, KeyframeInterpolationType.LINEAR);
                        } else if (cfg.type === "hold") {
                            p.setInterpolationTypeAtKey(k, p.keyInInterpolationType(k), KeyframeInterpolationType.HOLD);
                        } else {
                            var inE = p.keyInTemporalEase(k);
                            var outE = p.keyOutTemporalEase(k);
                            var newIn = [];
                            var newOut = [];
                            for (var d = 0; d < inE.length; d++) {
                                newIn.push(new KeyframeEase(0, cfg.inInf));
                            }
                            for (var d2 = 0; d2 < outE.length; d2++) {
                                newOut.push(new KeyframeEase(0, cfg.outInf));
                            }
                            p.setInterpolationTypeAtKey(k, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
                            p.setTemporalEaseAtKey(k, newIn, newOut);
                        }
                        applied++;
                        propTouched = true;
                    } catch (err) {
                        warnings.push("Could not ease " + p.name + " key #" + k);
                    }
                }
                if (propTouched) { propCount++; }
            }
        });

        if (applied === 0) {
            return MilExt.Result.fail("NO_SELECTION", "Select at least one keyframe before applying easing.", "", warnings);
        }

        return MilExt.Result.ok("Applied easing to " + applied + " keyframe(s) on " + propCount + " propert" + (propCount === 1 ? "y" : "ies") + ".", { applied: applied }, warnings);
    }

    function enableTimeRemap() {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var lg = MilExt.Guards.requireSelectedLayers(cg.comp);
        if (lg.error) { return lg.error; }

        var enabled = 0;
        var warnings = [];

        MilExt.Undo.run("Enable Time Remap", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                if (!(lyr instanceof AVLayer) || !lyr.canSetTimeRemapEnabled) {
                    warnings.push("Skipped " + lyr.name + ": does not support Time Remapping.");
                    continue;
                }
                lyr.timeRemapEnabled = true;
                var tr = lyr.property("ADBE Time Remapping");
                if (tr && tr.numKeys >= 2) {
                    // Trim second key safely inside footage duration by 1 frame if at end.
                    var lastT = tr.keyTime(tr.numKeys);
                    if (lastT > lyr.outPoint) {
                        var safeOut = lyr.outPoint - (1 / cg.comp.frameRate);
                        if (safeOut > lyr.inPoint) {
                            var val = tr.valueAtTime(safeOut, false);
                            tr.setValueAtTime(safeOut, val);
                        }
                    }
                }
                enabled++;
            }
        });

        if (enabled === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", "None of the selected layers support Time Remapping.", "", warnings);
        }

        return MilExt.Result.ok("Enabled Time Remap on " + enabled + " layer(s).", { enabled: enabled }, warnings);
    }

    function freezeFrameAtCTI(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp);
        if (lg.error) { return lg.error; }

        var mode = (payload && payload.mode) ? payload.mode : "hold";
        var created = 0;
        var warnings = [];

        MilExt.Undo.run("Freeze Frame at CTI", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                if (!(lyr instanceof AVLayer) || !lyr.canSetTimeRemapEnabled) {
                    warnings.push("Skipped " + lyr.name + ": cannot freeze non-AV layer.");
                    continue;
                }
                if (comp.time < lyr.inPoint || comp.time > lyr.outPoint) {
                    warnings.push("Skipped " + lyr.name + ": CTI is outside layer span.");
                    continue;
                }

                var target = lyr;
                if (mode === "split") {
                    target = lyr.duplicate();
                    target.moveBefore(lyr);
                    target.inPoint = comp.time;
                    target.outPoint = lyr.outPoint;
                    lyr.outPoint = comp.time;
                }

                target.timeRemapEnabled = true;
                var tr = target.property("ADBE Time Remapping");
                if (tr) {
                    var freezeVal = tr.valueAtTime(comp.time, false);
                    if (mode === "hold") {
                        // Set a hold keyframe at CTI and clear subsequent keys so the frame stays frozen.
                        var kIdx = tr.addKey(comp.time);
                        tr.setValueAtKey(kIdx, freezeVal);
                        tr.setInterpolationTypeAtKey(kIdx, tr.keyInInterpolationType(kIdx), KeyframeInterpolationType.HOLD);
                        for (var r = tr.numKeys; r > kIdx; r--) {
                            tr.removeKey(r);
                        }
                    } else {
                        for (var d = tr.numKeys; d >= 1; d--) {
                            tr.removeKey(d);
                        }
                        var fk = tr.addKey(comp.time);
                        tr.setValueAtKey(fk, freezeVal);
                        tr.setInterpolationTypeAtKey(fk, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD);
                    }
                    created++;
                }
            }
        });

        if (created === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", "Could not freeze frame on selected layer(s).", "", warnings);
        }

        return MilExt.Result.ok("Created freeze frame on " + created + " layer(s).", { created: created }, warnings);
    }

    function addBeatMarkers(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var opts = payload || {};
        var mode = opts.mode || "bpm";
        var target = opts.target || "comp";

        var stepSec = 0;
        if (mode === "bpm") {
            var bpm = MilExt.Utils.parseFloatStrict(opts.bpm, NaN);
            if (isNaN(bpm) || bpm <= 0 || bpm > 600) {
                return MilExt.Result.fail("INVALID_INPUT", "Enter a BPM between 1 and 600.");
            }
            var mult = MilExt.Utils.parseFloatStrict(opts.multiplier, 1);
            stepSec = (60.0 / bpm) * (mult > 0 ? mult : 1);
        } else {
            var frames = MilExt.Utils.parseFloatStrict(opts.frames, NaN);
            if (isNaN(frames) || frames <= 0) {
                return MilExt.Result.fail("INVALID_INPUT", "Enter a frame interval greater than 0.");
            }
            stepSec = frames / comp.frameRate;
        }

        var startT = comp.workAreaStart;
        var endT = comp.workAreaStart + comp.workAreaDuration;
        var expected = Math.floor((endT - startT) / stepSec) + 1;
        if (expected > 500) {
            return MilExt.Result.fail("INVALID_INPUT", "That interval creates " + expected + " markers (limit: 500). Increase the interval or shorten the Work Area.");
        }

        var markerProp = null;
        if (target === "layer") {
            var lg = MilExt.Guards.requireSelectedLayers(comp);
            if (lg.error) { return lg.error; }
            markerProp = lg.layers[0].property("ADBE Marker");
        } else {
            markerProp = comp.markerProperty;
        }

        if (!markerProp) {
            return MilExt.Result.fail("API_ERROR", "Marker track is unavailable in this host.");
        }

        var added = 0;
        var prefix = MilExt.Utils.trim(opts.label || "B");
        MilExt.Undo.run("Add Beat Markers", function () {
            var t = startT;
            var n = 1;
            while (t <= endT + 0.0001 && added < 500) {
                var mv = new MarkerValue(prefix ? (prefix + n) : "");
                markerProp.setValueAtTime(t, mv);
                added++;
                n++;
                t = startT + (n - 1) * stepSec;
            }
        });

        return MilExt.Result.ok("Added " + added + " marker(s) across Work Area.", { added: added, stepSec: stepSec });
    }

    function splitLayers(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp);
        if (lg.error) { return lg.error; }

        var mode = (payload && payload.mode) ? payload.mode : "cti";
        var cutTimes = [];

        if (mode === "markers") {
            var mp = comp.markerProperty;
            if (!mp || mp.numKeys === 0) {
                return MilExt.Result.fail("INVALID_SELECTION", "No composition markers found.");
            }
            for (var m = 1; m <= mp.numKeys; m++) {
                cutTimes.push(mp.keyTime(m));
            }
        } else {
            cutTimes.push(comp.time);
        }

        cutTimes.sort(function (a, b) { return a - b; });
        var splits = 0;

        MilExt.Undo.run("Split Layers", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var cur = lg.layers[i];
                for (var c = 0; c < cutTimes.length; c++) {
                    var t = cutTimes[c];
                    if (t > cur.inPoint + MIN_TIME_EPS && t < cur.outPoint - MIN_TIME_EPS) {
                        var dup = cur.duplicate();
                        dup.moveBefore(cur);
                        var origOut = cur.outPoint;
                        cur.outPoint = t;
                        dup.inPoint = t;
                        dup.outPoint = origOut;
                        cur = dup;
                        splits++;
                    }
                }
            }
        });

        if (splits === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", "No cut times intersected the selected layer(s).");
        }

        return MilExt.Result.ok("Created " + splits + " split(s).", { splits: splits });
    }

    return {
        stretchKeyframes: stretchKeyframes,
        stretchLayerAllKeyframes: stretchLayerAllKeyframes,
        applyEasingPreset: applyEasingPreset,
        enableTimeRemap: enableTimeRemap,
        freezeFrameAtCTI: freezeFrameAtCTI,
        addBeatMarkers: addBeatMarkers,
        splitLayers: splitLayers
    };
}());
