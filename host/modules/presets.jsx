/*
 * Mil-Extension — Module 5: PRESETS (ES3)
 * - Stores user favorites & expression snippets in userData/MilExtension/favorites.json
 * - Adds/removes/scans .ffx preset files & folders (pure ExtendScript File/Folder)
 * - Applies .ffx preset and optionally chains graph-preserving Keyframe Stretch
 */
if (typeof $.global.MilExt === "undefined" || !$.global.MilExt) {
    $.global.MilExt = {};
}

$.global.MilExt.presets = (function () {
    function getStoreFile() {
        var dir = new Folder(Folder.userData.fsName + "/MilExtension");
        if (!dir.exists) {
            dir.create();
        }
        return new File(dir.fsName + "/favorites.json");
    }

    function readStore() {
        var f = getStoreFile();
        var empty = { presets: [], snippets: [] };
        if (!f.exists) { return empty; }
        try {
            f.encoding = "UTF-8";
            if (!f.open("r")) { return empty; }
            var text = f.read();
            f.close();
            var data = MilExt.JSON.parse(text);
            if (!data || typeof data !== "object") { return empty; }
            if (!data.presets) { data.presets = []; }
            if (!data.snippets) { data.snippets = []; }
            return data;
        } catch (err) {
            return empty;
        }
    }

    function writeStore(data) {
        var f = getStoreFile();
        f.encoding = "UTF-8";
        if (!f.open("w")) {
            throw new Error("Could not open favorites file for writing: " + f.fsName);
        }
        f.write(MilExt.JSON.stringify(data));
        f.close();
    }

    function listAll() {
        var store = readStore();
        var presetOut = [];
        for (var i = 0; i < store.presets.length; i++) {
            var p = store.presets[i];
            var file = new File(p.path);
            presetOut.push({
                name: p.name,
                path: p.path,
                exists: file.exists
            });
        }
        return MilExt.Result.ok("Loaded favorites.", {
            presets: presetOut,
            snippets: store.snippets,
            storePath: getStoreFile().fsName
        });
    }

    function addPresetFile() {
        var picked = File.openDialog("Select After Effects Preset (.ffx)", "*.ffx", true);
        if (!picked) {
            return MilExt.Result.ok("Cancelled.", { added: 0 });
        }
        var files = (picked instanceof Array) ? picked : [picked];
        var store = readStore();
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
        writeStore(store);
        return MilExt.Result.ok("Added " + added + " preset(s).", { added: added });
    }

    function scanFolder(folder, outFiles, depth) {
        if (depth > 3 || outFiles.length >= 200) { return; }
        var entries = folder.getFiles();
        for (var i = 0; i < entries.length && outFiles.length < 200; i++) {
            var e = entries[i];
            if (e instanceof Folder) {
                scanFolder(e, outFiles, depth + 1);
            } else if (e instanceof File && /\.ffx$/i.test(e.name)) {
                outFiles.push(e);
            }
        }
    }

    function addPresetFolder() {
        var dir = Folder.selectDialog("Select folder containing .ffx presets");
        if (!dir) {
            return MilExt.Result.ok("Cancelled.", { added: 0 });
        }
        var found = [];
        scanFolder(dir, found, 0);
        if (!found.length) {
            return MilExt.Result.fail("FILE_ERROR", "No .ffx files found in selected folder.");
        }
        var store = readStore();
        var existing = {};
        for (var i = 0; i < store.presets.length; i++) {
            existing[store.presets[i].path.toLowerCase()] = true;
        }
        var added = 0;
        for (var j = 0; j < found.length; j++) {
            var f = found[j];
            var key = f.fsName.toLowerCase();
            if (existing[key]) { continue; }
            store.presets.push({
                name: decodeURI(f.name).replace(/\.ffx$/i, ""),
                path: f.fsName
            });
            existing[key] = true;
            added++;
        }
        writeStore(store);
        return MilExt.Result.ok("Imported " + added + " preset(s) from folder.", { added: added });
    }

    function removePreset(payload) {
        var targetPath = payload && payload.path ? String(payload.path).toLowerCase() : "";
        if (!targetPath) {
            return MilExt.Result.fail("INVALID_INPUT", "Missing preset path.");
        }
        var store = readStore();
        var next = [];
        for (var i = 0; i < store.presets.length; i++) {
            if (store.presets[i].path.toLowerCase() !== targetPath) {
                next.push(store.presets[i]);
            }
        }
        store.presets = next;
        writeStore(store);
        return MilExt.Result.ok("Removed preset from favorites.", { remaining: next.length });
    }

    function applyPreset(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp);
        if (lg.error) { return lg.error; }

        var path = payload && payload.path ? String(payload.path) : "";
        var autoStretch = !!(payload && payload.autoStretch);
        var stretchMode = (payload && payload.stretchMode) ? payload.stretchMode : "layer";
        var file = new File(path);
        if (!file.exists) {
            return MilExt.Result.fail("FILE_ERROR", "Preset file not found on disk.", path);
        }

        var applied = 0;
        var stretchedKeys = 0;
        var warnings = [];

        MilExt.Undo.run("Apply Preset", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                try {
                    lyr.applyPreset(file);
                    applied++;
                    if (autoStretch && MilExt.time && typeof MilExt.time.stretchLayerAllKeyframes === "function") {
                        var st = MilExt.time.stretchLayerAllKeyframes(comp, lyr, stretchMode);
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
            return MilExt.Result.fail("API_ERROR", warnings.length ? warnings[0] : "Could not apply preset.", "", warnings);
        }

        var msg = "Applied preset to " + applied + " layer(s)";
        if (autoStretch && stretchedKeys > 0) {
            msg += " & stretched " + stretchedKeys + " key(s)";
        }
        return MilExt.Result.ok(msg + ".", { applied: applied, stretchedKeys: stretchedKeys }, warnings);
    }

    function saveSnippet(payload) {
        var name = MilExt.Utils.trim(payload && payload.name ? payload.name : "");
        var code = payload && payload.code ? String(payload.code) : "";
        if (!name || !MilExt.Utils.trim(code)) {
            return MilExt.Result.fail("INVALID_INPUT", "Provide both a snippet name and expression code.");
        }
        var store = readStore();
        var replaced = false;
        for (var i = 0; i < store.snippets.length; i++) {
            if (store.snippets[i].name.toLowerCase() === name.toLowerCase()) {
                store.snippets[i].code = code;
                store.snippets[i].name = name;
                replaced = true;
                break;
            }
        }
        if (!replaced) {
            store.snippets.push({ name: name, code: code });
        }
        writeStore(store);
        return MilExt.Result.ok((replaced ? "Updated" : "Saved") + " snippet '" + name + "'.", { name: name });
    }

    function removeSnippet(payload) {
        var name = payload && payload.name ? String(payload.name).toLowerCase() : "";
        if (!name) {
            return MilExt.Result.fail("INVALID_INPUT", "Missing snippet name.");
        }
        var store = readStore();
        var next = [];
        for (var i = 0; i < store.snippets.length; i++) {
            if (store.snippets[i].name.toLowerCase() !== name) {
                next.push(store.snippets[i]);
            }
        }
        store.snippets = next;
        writeStore(store);
        return MilExt.Result.ok("Removed snippet.", { remaining: next.length });
    }

    return {
        listAll: listAll,
        addPresetFile: addPresetFile,
        addPresetFolder: addPresetFolder,
        removePreset: removePreset,
        applyPreset: applyPreset,
        saveSnippet: saveSnippet,
        removeSnippet: removeSnippet
    };
}());
