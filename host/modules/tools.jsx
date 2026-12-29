/*
 * Mil-Extension — Module: TOOLS (ES3)
 * Workflow upgrades:
 * - Quick Reverse preset library + auto-stretch (reverse_presets.json)
 * - CC Repetile (888 / Unfold), Motion Blur toggle, Rename Texts
 * - Work Area Align Start / End, Comp Align 3x3, Distribute to Markers
 * - Effect Clipboard (Copy/Paste All or Selected FX), Remove Effects, Fix Lag & Cache
 * - Render Current Frame (PNG), Scene Edit Detection
 * - Separate Delete Unused Comps (protects active comp)
 * - Safe Project Transfer (Copy/Paste selected Project items via transfer.aep)
 * - Favourite Visuals browser (visuals.json -> 1-click import to active comp)
 * - Utility: Comp Settings, Duplicate Layers, Quit AE
 */
if (typeof $.global.MilExt === "undefined" || !$.global.MilExt) {
    $.global.MilExt = {};
}

$.global.MilExt.tools = (function () {
    function getDataDir() {
        var dir = new Folder(Folder.userData.fsName + "/MilExtension");
        if (!dir.exists) { dir.create(); }
        return dir;
    }

    function readJsonFile(fileName, fallbackObj) {
        var f = new File(getDataDir().fsName + "/" + fileName);
        if (!f.exists) { return fallbackObj; }
        try {
            f.encoding = "UTF-8";
            if (!f.open("r")) { return fallbackObj; }
            var text = f.read();
            f.close();
            var parsed = MilExt.JSON.parse(text);
            return (parsed && typeof parsed === "object") ? parsed : fallbackObj;
        } catch (err) {
            return fallbackObj;
        }
    }

    function writeJsonFile(fileName, data) {
        var f = new File(getDataDir().fsName + "/" + fileName);
        f.encoding = "UTF-8";
        if (!f.open("w")) {
            throw new Error("Could not write " + f.fsName);
        }
        f.write(MilExt.JSON.stringify(data));
        f.close();
    }

    // -------------------------------------------------------------------------
    // Quick Reverse (.ffx + graph-preserving auto-stretch to clip)
    // -------------------------------------------------------------------------
    function listReversePresets() {
        var store = readJsonFile("reverse_presets.json", { presets: [] });
        if (!store.presets) { store.presets = []; }
        var out = [];
        for (var i = 0; i < store.presets.length; i++) {
            var p = store.presets[i];
            var f = new File(p.path);
            out.push({ name: p.name, path: p.path, exists: f.exists });
        }
        return MilExt.Result.ok("Loaded reverse presets.", { presets: out });
    }

    function addReversePreset() {
        var picked = File.openDialog("Select Reverse / Twixtor Preset (.ffx)", "*.ffx", true);
        if (!picked) {
            return MilExt.Result.ok("Cancelled.", { added: 0 });
        }
        var files = (picked instanceof Array) ? picked : [picked];
        var store = readJsonFile("reverse_presets.json", { presets: [] });
        if (!store.presets) { store.presets = []; }
        var existing = {};
        for (var i = 0; i < store.presets.length; i++) {
            existing[store.presets[i].path.toLowerCase()] = true;
        }
        var added = 0;
        for (var j = 0; j < files.length; j++) {
            var f = files[j];
            if (!f.exists) { continue; }
            var key = f.fsName.toLowerCase();
            if (existing[key]) { continue; }
            store.presets.push({
                name: decodeURI(f.name).replace(/\.ffx$/i, ""),
                path: f.fsName
            });
            existing[key] = true;
            added++;
        }
        writeJsonFile("reverse_presets.json", store);
        return MilExt.Result.ok("Added " + added + " reverse preset(s).", { added: added });
    }

    function removeReversePreset(payload) {
        var path = payload && payload.path ? String(payload.path).toLowerCase() : "";
        var store = readJsonFile("reverse_presets.json", { presets: [] });
        var next = [];
        for (var i = 0; i < (store.presets || []).length; i++) {
            if (store.presets[i].path.toLowerCase() !== path) {
                next.push(store.presets[i]);
            }
        }
        store.presets = next;
        writeJsonFile("reverse_presets.json", store);
        return MilExt.Result.ok("Removed reverse preset.", { remaining: next.length });
    }

    function applyReversePreset(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp);
        if (lg.error) { return lg.error; }

        var path = payload && payload.path ? String(payload.path) : "";
        var file = new File(path);
        if (!file.exists) {
            return MilExt.Result.fail("FILE_ERROR", "Reverse preset file not found.", path);
        }

        var applied = 0;
        var stretchedKeys = 0;
        var warnings = [];

        MilExt.Undo.run("Quick Reverse", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                try {
                    lyr.applyPreset(file);
                    applied++;
                    if (MilExt.time && typeof MilExt.time.stretchLayerAllKeyframes === "function") {
                        var st = MilExt.time.stretchLayerAllKeyframes(comp, lyr, "layer");
                        stretchedKeys += st.stretchedKeys || 0;
                        if (st.warnings && st.warnings.length) {
                            for (var w = 0; w < st.warnings.length; w++) {
                                warnings.push(st.warnings[w]);
                            }
                        }
                    }
                } catch (err) {
                    warnings.push("Failed on " + lyr.name + ": " + err.message);
                }
            }
        });

        if (applied === 0) {
            return MilExt.Result.fail("API_ERROR", warnings.length ? warnings[0] : "Could not apply reverse preset.", "", warnings);
        }
        return MilExt.Result.ok(
            "Applied reverse preset to " + applied + " layer(s)" + (stretchedKeys > 0 ? " & stretched " + stretchedKeys + " key(s)." : "."),
            { applied: applied, stretchedKeys: stretchedKeys },
            warnings
        );
    }

    // -------------------------------------------------------------------------
    // Layer Tools: CC Repetile, Motion Blur, Rename Texts, Align Start/End
    // -------------------------------------------------------------------------
    function applyCCRepetile() {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var lg = MilExt.Guards.requireSelectedLayers(cg.comp);
        if (lg.error) { return lg.error; }

        var count = 0;
        var warnings = [];
        var propNames = ["Expand Right", "Expand Left", "Expand Down", "Expand Up"];

        MilExt.Undo.run("CC Repetile 888", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                var parade = lyr.property("ADBE Effect Parade");
                if (!parade) {
                    warnings.push("Skipped " + lyr.name + ": does not support effects.");
                    continue;
                }
                var fx = null;
                try {
                    fx = parade.addProperty("CC RepeTile");
                } catch (eAdd) {
                    warnings.push("Could not add CC RepeTile to " + lyr.name + ": " + eAdd.message);
                    continue;
                }
                if (!fx) { continue; }
                for (var p = 0; p < propNames.length; p++) {
                    var ep = fx.property(propNames[p]);
                    if (ep) {
                        try { ep.setValue(888); } catch (eVal) {}
                    }
                }
                var tiling = fx.property("Tiling");
                if (tiling) {
                    var unfoldIdx = 4; // 1: Repeat, 2: Checker Flip H, 3: Checker Flip V, 4: Unfold
                    try {
                        if (tiling.propertyValueNames && tiling.propertyValueNames.length) {
                            for (var ti = 0; ti < tiling.propertyValueNames.length; ti++) {
                                if (String(tiling.propertyValueNames[ti]).toLowerCase() === "unfold") {
                                    unfoldIdx = ti + 1;
                                    break;
                                }
                            }
                        }
                    } catch (eNames) {}
                    try { tiling.setValue(unfoldIdx); } catch (eTile) {
                        warnings.push("Could not set Tiling on " + lyr.name + ".");
                    }
                }
                count++;
            }
        });

        if (count === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", warnings.length ? warnings[0] : "Could not apply CC RepeTile.", "", warnings);
        }
        return MilExt.Result.ok("Applied CC RepeTile (888, Unfold) to " + count + " layer(s).", { count: count }, warnings);
    }

    function toggleMotionBlur() {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp);
        if (lg.error) { return lg.error; }

        var anyOff = false;
        var i;
        for (i = 0; i < lg.layers.length; i++) {
            if (lg.layers[i].canSetMotionBlur && !lg.layers[i].motionBlur) {
                anyOff = true;
                break;
            }
        }
        var targetState = anyOff;
        var count = 0;

        MilExt.Undo.run("Toggle Motion Blur", function () {
            if (targetState) { comp.motionBlur = true; }
            for (i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                if (lyr.canSetMotionBlur || (lyr instanceof AVLayer) || (lyr instanceof TextLayer) || (lyr instanceof ShapeLayer)) {
                    try {
                        lyr.motionBlur = targetState;
                        count++;
                    } catch (e) {}
                }
            }
        });

        return MilExt.Result.ok("Motion Blur " + (targetState ? "ON" : "OFF") + " for " + count + " layer(s).", { enabled: targetState, count: count });
    }

    function renameTextLayers() {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var lg = MilExt.Guards.requireSelectedLayers(cg.comp, { requireUnlocked: false });
        if (lg.error) { return lg.error; }

        var renamed = 0;
        var warnings = [];
        MilExt.Undo.run("Rename Text Layers", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                if (!(lyr instanceof TextLayer)) {
                    warnings.push("Skipped " + lyr.name + ": not a text layer.");
                    continue;
                }
                var doc = lyr.property("ADBE Text Properties").property("ADBE Text Document").value;
                var clean = MilExt.Utils.trim(String(doc.text || "").replace(/[\r\n\t]+/g, " "));
                if (!clean) {
                    warnings.push("Skipped " + lyr.name + ": empty text.");
                    continue;
                }
                if (clean.length > 48) { clean = clean.substring(0, 48); }
                lyr.name = clean;
                renamed++;
            }
        });

        if (renamed === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", warnings.length ? warnings[0] : "Select one or more text layers.", "", warnings);
        }
        return MilExt.Result.ok("Renamed " + renamed + " text layer(s).", { renamed: renamed }, warnings);
    }

    function alignStartEndWorkArea(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp);
        if (lg.error) { return lg.error; }

        var edge = (payload && payload.edge === "end") ? "end" : "start";
        var targetT = edge === "end" ? (comp.workAreaStart + comp.workAreaDuration) : comp.workAreaStart;

        MilExt.Undo.run("Align Layer " + edge, function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                var delta = edge === "end" ? (targetT - lyr.outPoint) : (targetT - lyr.inPoint);
                lyr.startTime += delta;
            }
        });

        return MilExt.Result.ok("Aligned " + lg.layers.length + " layer(s) to Work Area " + edge + ".", { count: lg.layers.length });
    }

    // -------------------------------------------------------------------------
    // Align Tab: Comp Align 3x3 & Distribute to Comp Markers
    // -------------------------------------------------------------------------
    function alignToComp(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp);
        if (lg.error) { return lg.error; }

        var ax = MilExt.Utils.clamp(MilExt.Utils.parseFloatStrict(payload.x, 0.5), 0, 1);
        var ay = MilExt.Utils.clamp(MilExt.Utils.parseFloatStrict(payload.y, 0.5), 0, 1);
        var count = 0;
        var warnings = [];

        MilExt.Undo.run("Align to Comp", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                if (lyr instanceof CameraLayer || lyr instanceof LightLayer) {
                    warnings.push("Skipped " + lyr.name + ": camera/light layers excluded.");
                    continue;
                }
                var tr = lyr.property("ADBE Transform Group");
                var pos = tr ? tr.property("ADBE Position") : null;
                var ap = tr ? tr.property("ADBE Anchor Point") : null;
                var sc = tr ? tr.property("ADBE Scale") : null;
                if (!pos || !ap || !sc || pos.numKeys > 0 || pos.dimensionsSeparated) {
                    warnings.push("Skipped " + lyr.name + ": Position is keyframed or separated.");
                    continue;
                }
                var rect = lyr.sourceRectAtTime(comp.time, false);
                if (!rect || (rect.width === 0 && rect.height === 0)) {
                    warnings.push("Skipped " + lyr.name + ": empty bounds.");
                    continue;
                }

                var sx = sc.value[0] / 100.0;
                var sy = sc.value[1] / 100.0;
                var left = (rect.left - ap.value[0]) * sx;
                var top = (rect.top - ap.value[1]) * sy;
                var w = rect.width * sx;
                var h = rect.height * sy;

                var targetX = comp.width * ax;
                var targetY = comp.height * ay;
                var newPosX = targetX - (left + w * ax);
                var newPosY = targetY - (top + h * ay);
                var pv = pos.value;
                pos.setValue(pv.length >= 3 ? [newPosX, newPosY, pv[2]] : [newPosX, newPosY]);
                count++;
            }
        });

        if (count === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", warnings.length ? warnings[0] : "No layers aligned.", "", warnings);
        }
        return MilExt.Result.ok("Aligned " + count + " layer(s) to comp.", { count: count }, warnings);
    }

    function alignToMarkers() {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp);
        if (lg.error) { return lg.error; }

        var mp = comp.markerProperty;
        if (!mp || mp.numKeys === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", "No composition markers found. Add markers first.");
        }

        var markerTimes = [];
        for (var m = 1; m <= mp.numKeys; m++) {
            markerTimes.push(mp.keyTime(m));
        }
        markerTimes.sort(function (a, b) { return a - b; });

        var count = Math.min(lg.layers.length, markerTimes.length);
        var warnings = [];
        if (lg.layers.length > markerTimes.length) {
            warnings.push((lg.layers.length - markerTimes.length) + " extra layer(s) had no matching marker.");
        }

        MilExt.Undo.run("Align Layers to Markers", function () {
            for (var i = 0; i < count; i++) {
                var lyr = lg.layers[i];
                var delta = markerTimes[i] - lyr.inPoint;
                lyr.startTime += delta;
            }
        });

        return MilExt.Result.ok("Distributed " + count + " layer(s) to comp markers.", { count: count }, warnings);
    }

    // -------------------------------------------------------------------------
    // Effects Tab: Copy/Paste Effects, Remove Effects, Fix Lag & Cache
    // -------------------------------------------------------------------------
    function copyEffects(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var mode = (payload && payload.mode === "selected") ? "selected" : "all";
        var copyId = app.findMenuCommandId("Copy");
        if (!copyId) {
            return MilExt.Result.fail("API_ERROR", "Copy menu command unavailable.");
        }

        if (mode === "all") {
            var lg = MilExt.Guards.requireSelectedLayers(comp, { requireUnlocked: false });
            if (lg.error) { return lg.error; }
            var lyr = lg.layers[0];
            var parade = lyr.property("ADBE Effect Parade");
            if (!parade || parade.numProperties === 0) {
                return MilExt.Result.fail("INVALID_SELECTION", "Selected layer has no effects to copy.");
            }
            // Deselect everything first, then select all effects on the first selected layer.
            var oldProps = comp.selectedProperties.slice(0);
            var i;
            for (i = 0; i < oldProps.length; i++) {
                try { oldProps[i].selected = false; } catch (e0) {}
            }
            for (i = 1; i <= parade.numProperties; i++) {
                try { parade.property(i).selected = true; } catch (e1) {}
            }
            app.executeCommand(copyId);
            return MilExt.Result.ok("Copied all " + parade.numProperties + " effect(s) from " + lyr.name + ".", { count: parade.numProperties });
        }

        // Selected effects mode
        var selFx = 0;
        var sp = comp.selectedProperties || [];
        for (var j = 0; j < sp.length; j++) {
            if (sp[j] && sp[j].parentProperty && sp[j].parentProperty.matchName === "ADBE Effect Parade") {
                selFx++;
            }
        }
        if (selFx === 0) {
            return MilExt.Result.fail("NO_SELECTION", "Select one or more effects in Effect Controls first.");
        }
        app.executeCommand(copyId);
        return MilExt.Result.ok("Copied " + selFx + " selected effect(s).", { count: selFx });
    }

    function pasteEffects() {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var lg = MilExt.Guards.requireSelectedLayers(cg.comp);
        if (lg.error) { return lg.error; }

        var pasteId = app.findMenuCommandId("Paste");
        if (!pasteId) {
            return MilExt.Result.fail("API_ERROR", "Paste menu command unavailable.");
        }
        app.executeCommand(pasteId);
        return MilExt.Result.ok("Pasted effect(s) onto selected layer(s).", { count: lg.layers.length });
    }

    function removeEffects() {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var lg = MilExt.Guards.requireSelectedLayers(cg.comp);
        if (lg.error) { return lg.error; }

        var removed = 0;
        MilExt.Undo.run("Remove All Effects", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var parade = lg.layers[i].property("ADBE Effect Parade");
                if (!parade) { continue; }
                for (var e = parade.numProperties; e >= 1; e--) {
                    try {
                        parade.property(e).remove();
                        removed++;
                    } catch (err) {}
                }
            }
        });

        if (removed === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", "No effects found on selected layer(s).");
        }
        return MilExt.Result.ok("Removed " + removed + " effect(s).", { removed: removed });
    }

    function purgeCache() {
        try {
            app.purge(PurgeTarget.ALL_CACHES);
            return MilExt.Result.ok("Purged all memory & disk caches.");
        } catch (err) {
            return MilExt.Result.fromError(err, "API_ERROR");
        }
    }

    // -------------------------------------------------------------------------
    // Project Tab: Render Frame, Scene Edit Detection, Unused Comps, Transfer
    // -------------------------------------------------------------------------
    function renderCurrentFrame() {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var outFile = File.saveDialog("Save Current Frame as PNG", "*.png");
        if (!outFile) {
            return MilExt.Result.ok("Cancelled.", null);
        }
        if (!/\.png$/i.test(outFile.name)) {
            outFile = new File(outFile.fsName + ".png");
        }
        try {
            if (typeof comp.saveFrameToPng === "function") {
                comp.saveFrameToPng(comp.time, outFile);
                return MilExt.Result.ok("Saved frame to " + decodeURI(outFile.name) + ".", { path: outFile.fsName });
            }
            return MilExt.Result.fail("API_ERROR", "comp.saveFrameToPng is unavailable in this AE version.");
        } catch (err) {
            return MilExt.Result.fromError(err, "API_ERROR");
        }
    }

    function sceneEditDetection() {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var cmdId = app.findMenuCommandId("Scene Edit Detection...");
        if (!cmdId) {
            cmdId = app.findMenuCommandId("Scene Edit Detection");
        }
        if (!cmdId) {
            return MilExt.Result.fail("API_ERROR", "Scene Edit Detection menu command not found in this AE version.");
        }
        app.executeCommand(cmdId);
        return MilExt.Result.ok("Opened Scene Edit Detection.");
    }

    function countUnusedComps() {
        var active = MilExt.Guards.getActiveComp();
        var count = 0;
        var names = [];
        for (var i = 1; i <= app.project.numItems; i++) {
            var it = app.project.item(i);
            if (it === active) { continue; }
            if (it instanceof CompItem && (!it.usedIn || it.usedIn.length === 0)) {
                count++;
                if (names.length < 5) { names.push(it.name); }
            }
        }
        return MilExt.Result.ok("Found " + count + " unused composition(s).", { count: count, names: names });
    }

    function purgeUnusedComps() {
        var active = MilExt.Guards.getActiveComp();
        var removed = 0;
        MilExt.Undo.run("Delete Unused Comps", function () {
            for (var i = app.project.numItems; i >= 1; i--) {
                var it = app.project.item(i);
                if (it === active) { continue; }
                if (it instanceof CompItem && (!it.usedIn || it.usedIn.length === 0)) {
                    try {
                        it.remove();
                        removed++;
                    } catch (e) {}
                }
            }
        });
        return MilExt.Result.ok("Removed " + removed + " unused composition(s).", { removed: removed });
    }

    function getTransferFile() {
        return new File(getDataDir().fsName + "/transfer.aep");
    }

    function checkProjectTransferState() {
        var hasFile = !!(app.project && app.project.file && app.project.file.exists);
        var dirty = !!(app.project && app.project.dirty);
        var selCount = (app.project && app.project.selection) ? app.project.selection.length : 0;
        var hasTransfer = getTransferFile().exists;
        return MilExt.Result.ok("Transfer state checked.", {
            hasFile: hasFile,
            dirty: dirty,
            selectionCount: selCount,
            hasTransfer: hasTransfer
        });
    }

    function copyProjectItems() {
        if (!app.project || !app.project.selection || app.project.selection.length === 0) {
            return MilExt.Result.fail("NO_SELECTION", "Select one or more items/folders/comps in the Project panel first.");
        }
        if (!app.project.file || !app.project.file.exists) {
            return MilExt.Result.fail("INVALID_SELECTION", "Save your project once before copying items between projects.");
        }

        var originalFile = app.project.file;
        var selectedNames = [];
        var i;
        for (i = 0; i < app.project.selection.length; i++) {
            selectedNames.push({
                name: app.project.selection[i].name,
                isFolder: (app.project.selection[i] instanceof FolderItem),
                isComp: (app.project.selection[i] instanceof CompItem)
            });
        }

        var transferFile = getTransferFile();
        try {
            // Save original file first if dirty (caller confirms beforehand!).
            if (app.project.dirty) {
                app.project.save(originalFile);
            }
            // Copy original .aep on disk so we NEVER alter the active project path during save!
            originalFile.copy(transferFile);
            app.open(transferFile);
            var workProj = app.project;

            var keep = [];
            for (i = 0; i < selectedNames.length; i++) {
                var target = selectedNames[i];
                for (var j = 1; j <= workProj.numItems; j++) {
                    var cand = workProj.item(j);
                    if (cand.name !== target.name) { continue; }
                    if (target.isFolder && !(cand instanceof FolderItem)) { continue; }
                    if (target.isComp && !(cand instanceof CompItem)) { continue; }
                    keep.push(cand);
                    break;
                }
            }
            if (!keep.length) {
                workProj.close(CloseOptions.DO_NOT_SAVE_CHANGES);
                app.open(originalFile);
                return MilExt.Result.fail("INVALID_SELECTION", "Could not locate selected items in project copy.");
            }
            workProj.reduceProject(keep);
            workProj.save(transferFile);
            workProj.close(CloseOptions.DO_NOT_SAVE_CHANGES);
            app.open(originalFile);
            return MilExt.Result.ok("Copied " + keep.length + " project item(s) to transfer buffer.", { count: keep.length });
        } catch (err) {
            try { app.open(originalFile); } catch (eRestore) {}
            return MilExt.Result.fromError(err, "API_ERROR");
        }
    }

    function pasteProjectItems() {
        var transferFile = getTransferFile();
        if (!transferFile.exists) {
            return MilExt.Result.fail("FILE_ERROR", "No copied project items found. Use Copy Project Items first.");
        }
        try {
            var imp = new ImportOptions(transferFile);
            if (imp.canImportAs(ImportAsType.PROJECT)) {
                imp.importAs = ImportAsType.PROJECT;
            }
            var imported = MilExt.Undo.run("Paste Project Items", function () {
                return app.project.importFile(imp);
            });
            return MilExt.Result.ok("Imported project items from transfer buffer.", { name: imported ? imported.name : "" });
        } catch (err) {
            return MilExt.Result.fromError(err, "API_ERROR");
        }
    }

    // -------------------------------------------------------------------------
    // Favourite Visuals (local images/overlays/video -> 1-click import)
    // -------------------------------------------------------------------------
    function listVisuals() {
        var store = readJsonFile("visuals.json", { items: [] });
        var out = [];
        for (var i = 0; i < (store.items || []).length; i++) {
            var v = store.items[i];
            out.push({ name: v.name, path: v.path, exists: (new File(v.path)).exists });
        }
        return MilExt.Result.ok("Loaded visuals.", { items: out });
    }

    function addVisualFile() {
        var filter = ($.os.indexOf("Windows") !== -1)
            ? "Media Files:*.png;*.jpg;*.jpeg;*.webp;*.mp4;*.mov;*.wav;*.mp3,All Files:*.*"
            : null;
        var picked = File.openDialog("Select Visual / Overlay / Audio", filter, true);
        if (!picked) {
            return MilExt.Result.ok("Cancelled.", { added: 0 });
        }
        var files = (picked instanceof Array) ? picked : [picked];
        var store = readJsonFile("visuals.json", { items: [] });
        if (!store.items) { store.items = []; }
        var existing = {};
        for (var i = 0; i < store.items.length; i++) {
            existing[store.items[i].path.toLowerCase()] = true;
        }
        var added = 0;
        for (var j = 0; j < files.length; j++) {
            var f = files[j];
            if (!f.exists) { continue; }
            var key = f.fsName.toLowerCase();
            if (existing[key]) { continue; }
            store.items.push({ name: decodeURI(f.name), path: f.fsName });
            existing[key] = true;
            added++;
        }
        writeJsonFile("visuals.json", store);
        return MilExt.Result.ok("Added " + added + " visual(s).", { added: added });
    }

    function removeVisual(payload) {
        var path = payload && payload.path ? String(payload.path).toLowerCase() : "";
        var store = readJsonFile("visuals.json", { items: [] });
        var next = [];
        for (var i = 0; i < (store.items || []).length; i++) {
            if (store.items[i].path.toLowerCase() !== path) {
                next.push(store.items[i]);
            }
        }
        store.items = next;
        writeJsonFile("visuals.json", store);
        return MilExt.Result.ok("Removed visual.", { remaining: next.length });
    }

    function importVisualToComp(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var path = payload && payload.path ? String(payload.path) : "";
        var file = new File(path);
        if (!file.exists) {
            return MilExt.Result.fail("FILE_ERROR", "Media file not found on disk.", path);
        }
        try {
            var addedName = "";
            MilExt.Undo.run("Import Visual", function () {
                var item = app.project.importFile(new ImportOptions(file));
                var lyr = comp.layers.add(item);
                lyr.startTime = comp.time;
                addedName = lyr.name;
            });
            return MilExt.Result.ok("Imported " + addedName + " at CTI.", { name: addedName });
        } catch (err) {
            return MilExt.Result.fromError(err, "API_ERROR");
        }
    }

    // -------------------------------------------------------------------------
    // More Tab: Comp Settings, Duplicate, Quit AE
    // -------------------------------------------------------------------------
    function openCompSettings() {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var cmdId = app.findMenuCommandId("Composition Settings...");
        if (!cmdId) {
            return MilExt.Result.fail("API_ERROR", "Composition Settings command not found.");
        }
        app.executeCommand(cmdId);
        return MilExt.Result.ok("Opened Composition Settings.");
    }

    function duplicateSelectedLayers() {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var lg = MilExt.Guards.requireSelectedLayers(cg.comp, { requireUnlocked: false });
        if (lg.error) { return lg.error; }

        var count = 0;
        MilExt.Undo.run("Duplicate Layers", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                lg.layers[i].duplicate();
                count++;
            }
        });
        return MilExt.Result.ok("Duplicated " + count + " layer(s).", { count: count });
    }

    function quitAfterEffects() {
        try {
            app.quit();
            return MilExt.Result.ok("Quitting After Effects...");
        } catch (err) {
            return MilExt.Result.fromError(err, "API_ERROR");
        }
    }

    return {
        listReversePresets: listReversePresets,
        addReversePreset: addReversePreset,
        removeReversePreset: removeReversePreset,
        applyReversePreset: applyReversePreset,
        applyCCRepetile: applyCCRepetile,
        toggleMotionBlur: toggleMotionBlur,
        renameTextLayers: renameTextLayers,
        alignStartEndWorkArea: alignStartEndWorkArea,
        alignToComp: alignToComp,
        alignToMarkers: alignToMarkers,
        copyEffects: copyEffects,
        pasteEffects: pasteEffects,
        removeEffects: removeEffects,
        purgeCache: purgeCache,
        renderCurrentFrame: renderCurrentFrame,
        sceneEditDetection: sceneEditDetection,
        countUnusedComps: countUnusedComps,
        purgeUnusedComps: purgeUnusedComps,
        checkProjectTransferState: checkProjectTransferState,
        copyProjectItems: copyProjectItems,
        pasteProjectItems: pasteProjectItems,
        listVisuals: listVisuals,
        addVisualFile: addVisualFile,
        removeVisual: removeVisual,
        importVisualToComp: importVisualToComp,
        openCompSettings: openCompSettings,
        duplicateSelectedLayers: duplicateSelectedLayers,
        quitAfterEffects: quitAfterEffects
    };
}());
