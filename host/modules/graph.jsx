/*
 * Mil-Extension — Module: GRAPH (ES3)
 * - Interactive Cubic-Bezier curve apply & read (Flow-compatible math)
 * - Persistent graph preset packs stored in userData/MilExtension/graphs.json
 * - Import / Export JSON packs (supports standard { name: [x1,y1,x2,y2] } and Flow exports)
 */
if (typeof $.global.MilExt === "undefined" || !$.global.MilExt) {
    $.global.MilExt = {};
}

$.global.MilExt.graph = (function () {
    var MIN_INF = 0.1;
    var MAX_INF = 100.0;
    var MIN_DT = 0.0001;

    function getDefaultPacks() {
        return [
            {
                id: "default",
                name: "Mil Default",
                presets: [
                    { name: "Ease", values: [0.25, 0.10, 0.25, 1.00] },
                    { name: "Smooth", values: [0.42, 0.00, 0.58, 1.00] },
                    { name: "Ease Out", values: [0.16, 1.00, 0.30, 1.00] },
                    { name: "Ease In", values: [0.70, 0.00, 0.84, 0.00] },
                    { name: "Snap Out", values: [0.00, 0.85, 0.15, 1.00] },
                    { name: "Whip In", values: [0.85, 0.00, 1.00, 0.15] },
                    { name: "Expo Out", values: [0.19, 1.00, 0.22, 1.00] },
                    { name: "Expo In", values: [0.95, 0.05, 0.79, 0.04] },
                    { name: "Expo InOut", values: [1.00, 0.00, 0.00, 1.00] },
                    { name: "Quint Out", values: [0.22, 1.00, 0.36, 1.00] },
                    { name: "Quint In", values: [0.64, 0.00, 0.78, 0.00] },
                    { name: "Hard Cut S", values: [0.88, 0.00, 0.12, 1.00] },
                    { name: "Fast Mid", values: [0.00, 0.75, 1.00, 0.25] },
                    { name: "Overshoot", values: [0.34, 1.38, 0.64, 1.00] },
                    { name: "Anticipate", values: [0.36, -0.35, 0.66, 1.00] },
                    { name: "Punch Out", values: [0.06, 0.98, 0.12, 1.00] },
                    { name: "Punch In", values: [0.94, 0.02, 0.96, 0.85] },
                    { name: "Linear", values: [0.33, 0.33, 0.67, 0.67] }
                ]
            }
        ];
    }

    function getStoreFile() {
        var dir = new Folder(Folder.userData.fsName + "/MilExtension");
        if (!dir.exists) {
            dir.create();
        }
        return new File(dir.fsName + "/graphs.json");
    }

    function readStore() {
        var f = getStoreFile();
        if (!f.exists) {
            return { activePackId: "default", packs: getDefaultPacks() };
        }
        try {
            f.encoding = "UTF-8";
            if (!f.open("r")) {
                return { activePackId: "default", packs: getDefaultPacks() };
            }
            var raw = f.read();
            f.close();
            var parsed = MilExt.JSON.parse(raw);
            if (!parsed || !parsed.packs || !parsed.packs.length) {
                return { activePackId: "default", packs: getDefaultPacks() };
            }
            return parsed;
        } catch (err) {
            return { activePackId: "default", packs: getDefaultPacks() };
        }
    }

    function writeStore(store) {
        var f = getStoreFile();
        f.encoding = "UTF-8";
        if (!f.open("w")) {
            throw new Error("Could not write graph presets file: " + f.fsName);
        }
        f.write(MilExt.JSON.stringify(store));
        f.close();
    }

    function clampCurveValues(vals) {
        if (!vals || vals.length !== 4) { return null; }
        var x1 = MilExt.Utils.clamp(MilExt.Utils.parseFloatStrict(vals[0], 0.25), 0, 1);
        var y1 = MilExt.Utils.clamp(MilExt.Utils.parseFloatStrict(vals[1], 0.1), -2, 3);
        var x2 = MilExt.Utils.clamp(MilExt.Utils.parseFloatStrict(vals[2], 0.25), 0, 1);
        var y2 = MilExt.Utils.clamp(MilExt.Utils.parseFloatStrict(vals[3], 1.0), -2, 3);
        return [
            MilExt.Utils.roundTo(x1, 3),
            MilExt.Utils.roundTo(y1, 3),
            MilExt.Utils.roundTo(x2, 3),
            MilExt.Utils.roundTo(y2, 3)
        ];
    }

    function findPackIndex(store, packId) {
        for (var i = 0; i < store.packs.length; i++) {
            if (store.packs[i].id === packId) { return i; }
        }
        return store.packs.length ? 0 : -1;
    }

    function slugify(name) {
        var s = String(name || "pack").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
        return (s || "pack") + "_" + (new Date().getTime());
    }

    function getLayerOfProperty(prop) {
        var cur = prop;
        while (cur && cur.parentProperty) {
            cur = cur.parentProperty;
        }
        return cur;
    }

    function isSpatialProp(prop) {
        if (!prop || !prop.isSpatial) { return false; }
        var vt = prop.propertyValueType;
        return vt === PropertyValueType.TwoD_SPATIAL || vt === PropertyValueType.ThreeD_SPATIAL;
    }

    function estimateSpatialDistance(prop, t0, t1, v0, v1) {
        var samples = 12;
        var prev = v0;
        var total = 0;
        var i, d, sq, cur;
        try {
            for (i = 1; i <= samples; i++) {
                var frac = i / samples;
                cur = (i === samples) ? v1 : prop.valueAtTime(t0 + (t1 - t0) * frac, true);
                sq = 0;
                for (d = 0; d < cur.length && d < prev.length; d++) {
                    var diff = cur[d] - prev[d];
                    sq += diff * diff;
                }
                total += Math.sqrt(sq);
                prev = cur;
            }
            return total;
        } catch (err) {
            sq = 0;
            for (d = 0; d < v1.length && d < v0.length; d++) {
                var delta = v1[d] - v0[d];
                sq += delta * delta;
            }
            return Math.sqrt(sq);
        }
    }

    function getSegmentValueDeltas(prop, k0, k1) {
        var t0 = prop.keyTime(k0);
        var t1 = prop.keyTime(k1);
        var vt = prop.propertyValueType;
        var easeSample = prop.keyOutTemporalEase(k0);
        var dims = easeSample ? easeSample.length : 1;

        if (vt === PropertyValueType.NO_VALUE || vt === PropertyValueType.CUSTOM_VALUE ||
            vt === PropertyValueType.SHAPE || vt === PropertyValueType.TEXT_DOCUMENT ||
            vt === PropertyValueType.MARKER) {
            var unit = [];
            for (var u = 0; u < dims; u++) { unit.push(0); }
            return { dt: t1 - t0, deltas: unit, numeric: false };
        }

        var v0 = prop.keyValue(k0);
        var v1 = prop.keyValue(k1);

        if (isSpatialProp(prop)) {
            return {
                dt: t1 - t0,
                deltas: [estimateSpatialDistance(prop, t0, t1, v0, v1)],
                numeric: true
            };
        }

        if (typeof v0 === "number" && typeof v1 === "number") {
            return { dt: t1 - t0, deltas: [v1 - v0], numeric: true };
        }

        var deltas = [];
        for (var i = 0; i < dims; i++) {
            var a = (v0 && v0.length > i) ? v0[i] : 0;
            var b = (v1 && v1.length > i) ? v1[i] : 0;
            deltas.push(b - a);
        }
        return { dt: t1 - t0, deltas: deltas, numeric: true };
    }

    function buildEaseFromBezier(deltas, dt, x, y, numeric) {
        var inf = MilExt.Utils.clamp(x * 100.0, MIN_INF, MAX_INF);
        var effX = Math.max(x, 0.001);
        var out = [];
        for (var i = 0; i < deltas.length; i++) {
            var spd = 0;
            if (numeric && dt > MIN_DT) {
                spd = (y / effX) * (deltas[i] / dt);
                if (!isFinite(spd)) { spd = 0; }
            }
            out.push(new KeyframeEase(spd, inf));
        }
        return out;
    }

    function applyCurve(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var opts = payload || {};
        var vals = clampCurveValues(opts.values);
        if (!vals) {
            return MilExt.Result.fail("INVALID_INPUT", "Curve requires 4 numeric values [x1, y1, x2, y2].");
        }
        var x1 = vals[0];
        var y1 = vals[1];
        var x2 = vals[2];
        var y2 = vals[3];
        var direction = opts.direction || "both"; // "out", "both", "in"

        var selProps = comp.selectedProperties || [];
        var appliedSegs = 0;
        var touchedProps = 0;
        var warnings = [];

        MilExt.Undo.run("Apply Graph Curve", function () {
            for (var i = 0; i < selProps.length; i++) {
                var prop = selProps[i];
                if (!prop || prop.propertyType !== PropertyType.PROPERTY) { continue; }
                if (prop.dimensionsSeparated) { continue; }
                if (!prop.selectedKeys || prop.selectedKeys.length < 2) { continue; }
                if (prop.propertyValueType === PropertyValueType.NO_VALUE || prop.propertyValueType === PropertyValueType.CUSTOM_VALUE) {
                    continue;
                }

                var lyr = getLayerOfProperty(prop);
                if (lyr && lyr.locked) {
                    warnings.push("Skipped locked layer: " + lyr.name);
                    continue;
                }

                var keys = [];
                for (var sk = 0; sk < prop.selectedKeys.length; sk++) {
                    keys.push(prop.selectedKeys[sk]);
                }
                keys.sort(function (a, b) { return a - b; });

                var propChanged = false;
                for (var s = 0; s < keys.length - 1; s++) {
                    var k0 = keys[s];
                    var k1 = keys[s + 1];
                    var seg = getSegmentValueDeltas(prop, k0, k1);
                    if (seg.dt < MIN_DT) {
                        continue;
                    }

                    try {
                        if (direction === "out" || direction === "both") {
                            var k0InType = prop.keyInInterpolationType(k0);
                            var k0InEase = prop.keyInTemporalEase(k0);
                            var k0OutEase = buildEaseFromBezier(seg.deltas, seg.dt, x1, y1, seg.numeric);
                            prop.setInterpolationTypeAtKey(k0, k0InType, KeyframeInterpolationType.BEZIER);
                            try { prop.setTemporalAutoBezierAtKey(k0, false); } catch (ab0) {}
                            try { prop.setTemporalContinuousAtKey(k0, false); } catch (tc0) {}
                            prop.setTemporalEaseAtKey(k0, k0InEase, k0OutEase);
                        }

                        if (direction === "in" || direction === "both") {
                            var k1OutType = prop.keyOutInterpolationType(k1);
                            var k1OutEase = prop.keyOutTemporalEase(k1);
                            var k1InEase = buildEaseFromBezier(seg.deltas, seg.dt, 1.0 - x2, 1.0 - y2, seg.numeric);
                            prop.setInterpolationTypeAtKey(k1, KeyframeInterpolationType.BEZIER, k1OutType);
                            try { prop.setTemporalAutoBezierAtKey(k1, false); } catch (ab1) {}
                            try { prop.setTemporalContinuousAtKey(k1, false); } catch (tc1) {}
                            prop.setTemporalEaseAtKey(k1, k1InEase, k1OutEase);
                        }

                        appliedSegs++;
                        propChanged = true;
                    } catch (err) {
                        warnings.push("Failed on " + prop.name + " (" + k0 + "->" + k1 + "): " + err.message);
                    }
                }
                if (propChanged) { touchedProps++; }
            }
        });

        if (appliedSegs === 0) {
            return MilExt.Result.fail(
                "NO_SELECTION",
                "Select at least 2 keyframes on an animated property to apply a graph curve.",
                "",
                warnings
            );
        }

        var outInfPct = MilExt.Utils.roundTo(MilExt.Utils.clamp(x1 * 100.0, MIN_INF, MAX_INF), 1);
        var inInfPct = MilExt.Utils.roundTo(MilExt.Utils.clamp((1.0 - x2) * 100.0, MIN_INF, MAX_INF), 1);
        return MilExt.Result.ok(
            "Applied (" + vals[0].toFixed(2) + ", " + vals[1].toFixed(2) + ", " + vals[2].toFixed(2) + ", " + vals[3].toFixed(2) + ") · Out " + outInfPct + "% / In " + inInfPct + "% to " + appliedSegs + " seg(s).",
            { segments: appliedSegs, props: touchedProps, values: vals, outInfluence: outInfPct, inInfluence: inInfPct },
            warnings
        );
    }

    function readCurveFromSelection() {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var selProps = comp.selectedProperties || [];

        for (var i = 0; i < selProps.length; i++) {
            var prop = selProps[i];
            if (!prop || prop.propertyType !== PropertyType.PROPERTY || prop.dimensionsSeparated) { continue; }
            if (!prop.selectedKeys || prop.selectedKeys.length < 2) { continue; }

            var keys = [];
            for (var sk = 0; sk < prop.selectedKeys.length; sk++) {
                keys.push(prop.selectedKeys[sk]);
            }
            keys.sort(function (a, b) { return a - b; });
            var k0 = keys[0];
            var k1 = keys[1];

            var seg = getSegmentValueDeltas(prop, k0, k1);
            if (seg.dt < MIN_DT) { continue; }

            var outEase = prop.keyOutTemporalEase(k0);
            var inEase = prop.keyInTemporalEase(k1);
            if (!outEase || !outEase.length || !inEase || !inEase.length) { continue; }

            var x1 = MilExt.Utils.clamp(outEase[0].influence / 100.0, 0, 1);
            var x2 = MilExt.Utils.clamp(1.0 - (inEase[0].influence / 100.0), 0, 1);
            var y1 = 0;
            var y2 = 1;

            if (seg.numeric && seg.deltas.length > 0) {
                var avgSpeed = seg.deltas[0] / seg.dt;
                if (Math.abs(avgSpeed) > 1e-6) {
                    y1 = (outEase[0].speed / avgSpeed) * x1;
                    y2 = 1.0 - (inEase[0].speed / avgSpeed) * (1.0 - x2);
                } else {
                    y1 = 0;
                    y2 = 1;
                }
            }

            var vals = clampCurveValues([x1, y1, x2, y2]);
            return MilExt.Result.ok(
                "Read curve from " + prop.name + " (" + vals[0].toFixed(2) + ", " + vals[1].toFixed(2) + ", " + vals[2].toFixed(2) + ", " + vals[3].toFixed(2) + ").",
                { values: vals, propertyName: prop.name }
            );
        }

        return MilExt.Result.fail("NO_SELECTION", "Select 2 adjacent keyframes on a property to read its curve.");
    }

    function listPacks() {
        var store = readStore();
        return MilExt.Result.ok("Loaded graph packs.", store);
    }

    function setActivePack(payload) {
        var store = readStore();
        var packId = payload && payload.packId ? String(payload.packId) : "";
        var idx = findPackIndex(store, packId);
        if (idx === -1) {
            return MilExt.Result.fail("INVALID_INPUT", "Graph pack not found.");
        }
        store.activePackId = store.packs[idx].id;
        writeStore(store);
        return MilExt.Result.ok("Switched graph pack.", store);
    }

    function createPack(payload) {
        var name = MilExt.Utils.trim(payload && payload.name ? payload.name : "");
        if (!name) {
            return MilExt.Result.fail("INVALID_INPUT", "Enter a pack name.");
        }
        var store = readStore();
        var id = slugify(name);
        store.packs.push({ id: id, name: name, presets: [] });
        store.activePackId = id;
        writeStore(store);
        return MilExt.Result.ok("Created pack '" + name + "'.", store);
    }

    function deletePack(payload) {
        var store = readStore();
        if (store.packs.length <= 1) {
            return MilExt.Result.fail("INVALID_INPUT", "At least one graph pack must remain.");
        }
        var packId = payload && payload.packId ? String(payload.packId) : store.activePackId;
        var next = [];
        var removedName = "";
        for (var i = 0; i < store.packs.length; i++) {
            if (store.packs[i].id === packId) {
                removedName = store.packs[i].name;
            } else {
                next.push(store.packs[i]);
            }
        }
        store.packs = next;
        store.activePackId = next[0].id;
        writeStore(store);
        return MilExt.Result.ok("Deleted pack '" + (removedName || packId) + "'.", store);
    }

    function savePreset(payload) {
        var store = readStore();
        var idx = findPackIndex(store, (payload && payload.packId) ? payload.packId : store.activePackId);
        if (idx === -1) {
            return MilExt.Result.fail("INVALID_INPUT", "No active graph pack.");
        }
        var vals = clampCurveValues(payload && payload.values);
        if (!vals) {
            return MilExt.Result.fail("INVALID_INPUT", "Invalid bezier values.");
        }
        var pack = store.packs[idx];
        var name = MilExt.Utils.trim(payload && payload.name ? payload.name : "");
        if (!name) {
            name = String(pack.presets.length + 1);
        }
        pack.presets.push({ name: name, values: vals });
        writeStore(store);
        return MilExt.Result.ok("Saved curve '" + name + "' to " + pack.name + ".", store);
    }

    function deletePreset(payload) {
        var store = readStore();
        var idx = findPackIndex(store, (payload && payload.packId) ? payload.packId : store.activePackId);
        if (idx === -1) {
            return MilExt.Result.fail("INVALID_INPUT", "No active graph pack.");
        }
        var pIndex = MilExt.Utils.parseIntStrict(payload && payload.index, -1);
        var pack = store.packs[idx];
        if (pIndex < 0 || pIndex >= pack.presets.length) {
            return MilExt.Result.fail("INVALID_INPUT", "Preset index out of range.");
        }
        var removed = pack.presets.splice(pIndex, 1);
        writeStore(store);
        return MilExt.Result.ok("Removed curve '" + (removed[0] ? removed[0].name : "") + "'.", store);
    }

    function importPackJson() {
        var filter = ($.os.indexOf("Windows") !== -1)
            ? "Flow & JSON Files:*.flow;*.json,All Files:*.*"
            : function (file) { return file instanceof Folder || /\.(flow|json)$/i.test(file.name); };
        var f = File.openDialog("Import Graph Presets (.flow / .json)", filter, false);
        if (!f) {
            return MilExt.Result.ok("Cancelled.", readStore());
        }
        try {
            f.encoding = "UTF-8";
            if (!f.open("r")) {
                return MilExt.Result.fail("FILE_ERROR", "Could not open file.");
            }
            var text = f.read();
            f.close();
            var parsed = MilExt.JSON.parse(text);
            var presets = [];

            function extractCurve(item) {
                if (!item) { return null; }
                if (item.values) { return clampCurveValues(item.values); }
                if (item.value) { return clampCurveValues(item.value); }
                return clampCurveValues(item);
            }

            // Support Flow (.flow) [{ _id, name, value:[...] }], { presets:[...] }, or { "Name": [...] }.
            if (Object.prototype.toString.call(parsed) === "[object Array]") {
                for (var i = 0; i < parsed.length; i++) {
                    var item = parsed[i];
                    var v = extractCurve(item);
                    if (v) {
                        presets.push({ name: (item && item.name !== undefined && String(item.name) !== "") ? String(item.name) : String(i + 1), values: v });
                    }
                }
            } else if (parsed && typeof parsed === "object") {
                if (parsed.presets && Object.prototype.toString.call(parsed.presets) === "[object Array]") {
                    for (var j = 0; j < parsed.presets.length; j++) {
                        var pr = parsed.presets[j];
                        var pv = extractCurve(pr);
                        if (pv) {
                            presets.push({ name: (pr && pr.name !== undefined) ? String(pr.name) : String(j + 1), values: pv });
                        }
                    }
                } else {
                    for (var k in parsed) {
                        if (Object.prototype.hasOwnProperty.call(parsed, k)) {
                            var cv = clampCurveValues(parsed[k]);
                            if (cv) {
                                presets.push({ name: k, values: cv });
                            }
                        }
                    }
                }
            }

            if (!presets.length) {
                return MilExt.Result.fail("FILE_ERROR", "No valid cubic-bezier presets found in file.");
            }

            var packName = decodeURI(f.name).replace(/\.(flow|json)$/i, "");
            if (parsed && typeof parsed === "object" && parsed.name && Object.prototype.toString.call(parsed) !== "[object Array]") {
                packName = String(parsed.name);
            }
            var store = readStore();
            var id = slugify(packName);
            store.packs.push({ id: id, name: packName, presets: presets });
            store.activePackId = id;
            writeStore(store);
            return MilExt.Result.ok("Imported " + presets.length + " curves into '" + packName + "'.", store);
        } catch (err) {
            return MilExt.Result.fromError(err, "FILE_ERROR");
        }
    }

    function exportPackJson(payload) {
        var store = readStore();
        var idx = findPackIndex(store, (payload && payload.packId) ? payload.packId : store.activePackId);
        if (idx === -1) {
            return MilExt.Result.fail("INVALID_INPUT", "No active graph pack.");
        }
        var pack = store.packs[idx];
        var f = File.saveDialog("Export Graph Pack as JSON", "*.json");
        if (!f) {
            return MilExt.Result.ok("Cancelled.", null);
        }
        try {
            if (!/\.json$/i.test(f.name)) {
                f = new File(f.fsName + ".json");
            }
            f.encoding = "UTF-8";
            if (!f.open("w")) {
                return MilExt.Result.fail("FILE_ERROR", "Could not save JSON file.");
            }
            var outObj = {};
            for (var i = 0; i < pack.presets.length; i++) {
                outObj[pack.presets[i].name] = pack.presets[i].values;
            }
            f.write(MilExt.JSON.stringify(outObj));
            f.close();
            return MilExt.Result.ok("Exported '" + pack.name + "' (" + pack.presets.length + " curves).", { path: f.fsName });
        } catch (err) {
            return MilExt.Result.fromError(err, "FILE_ERROR");
        }
    }

    return {
        applyCurve: applyCurve,
        readCurveFromSelection: readCurveFromSelection,
        listPacks: listPacks,
        setActivePack: setActivePack,
        createPack: createPack,
        deletePack: deletePack,
        savePreset: savePreset,
        deletePreset: deletePreset,
        importPackJson: importPackJson,
        exportPackJson: exportPackJson
    };
}());
