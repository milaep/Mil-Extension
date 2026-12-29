/*
 * Mil-Extension — Module 4: FX (ES3)
 * - Reset Transforms (with keyframe protection)
 * - Batch Rename (preview + apply)
 * - Expression Quick-Apply (cross-engine safe)
 * - Project Bin Organizer & Unused Footage Purge
 */
if (typeof $.global.MilExt === "undefined" || !$.global.MilExt) {
    $.global.MilExt = {};
}

$.global.MilExt.fx = (function () {
    function resetOneProp(prop, value, removeKeys) {
        if (!prop) { return false; }
        if (prop.numKeys > 0) {
            if (!removeKeys) { return false; }
            for (var k = prop.numKeys; k >= 1; k--) {
                prop.removeKey(k);
            }
        }
        prop.setValue(value);
        return true;
    }

    function resetTransforms(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp);
        if (lg.error) { return lg.error; }

        var target = (payload && payload.target) ? payload.target : "all";
        var removeKeys = !!(payload && payload.removeKeys);
        var updated = 0;
        var skippedKeys = 0;

        MilExt.Undo.run("Reset Transforms", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                var tr = lyr.property("ADBE Transform Group");
                if (!tr) { continue; }
                var touched = false;

                if (target === "position" || target === "all") {
                    var pos = tr.property("ADBE Position");
                    if (pos && !pos.dimensionsSeparated) {
                        var pv = lyr.threeDLayer ? [comp.width / 2, comp.height / 2, 0] : [comp.width / 2, comp.height / 2];
                        if (resetOneProp(pos, pv, removeKeys)) { touched = true; } else if (pos.numKeys > 0) { skippedKeys++; }
                    }
                }
                if (target === "scale" || target === "all") {
                    var sc = tr.property("ADBE Scale");
                    if (sc) {
                        var sv = lyr.threeDLayer ? [100, 100, 100] : [100, 100];
                        if (resetOneProp(sc, sv, removeKeys)) { touched = true; } else if (sc.numKeys > 0) { skippedKeys++; }
                    }
                }
                if (target === "rotation" || target === "all") {
                    var rz = tr.property("ADBE Rotate Z");
                    if (rz) {
                        if (resetOneProp(rz, 0, removeKeys)) { touched = true; } else if (rz.numKeys > 0) { skippedKeys++; }
                    }
                    if (lyr.threeDLayer) {
                        var rx = tr.property("ADBE Rotate X");
                        var ry = tr.property("ADBE Rotate Y");
                        if (rx) { resetOneProp(rx, 0, removeKeys); }
                        if (ry) { resetOneProp(ry, 0, removeKeys); }
                    }
                }
                if (target === "opacity" || target === "all") {
                    var op = tr.property("ADBE Opacity");
                    if (op) {
                        if (resetOneProp(op, 100, removeKeys)) { touched = true; } else if (op.numKeys > 0) { skippedKeys++; }
                    }
                }
                if (touched) { updated++; }
            }
        });

        var warnings = skippedKeys > 0
            ? [skippedKeys + " animated propert" + (skippedKeys === 1 ? "y" : "ies") + " skipped (enable 'Remove keyframes' to override)."]
            : [];

        if (updated === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", "No transforms were reset.", "", warnings);
        }
        return MilExt.Result.ok("Reset transforms on " + updated + " layer(s).", { updated: updated }, warnings);
    }

    function computeRenamedName(oldName, index1, opts) {
        var name = String(oldName);
        var find = opts.find ? String(opts.find) : "";
        var replace = opts.replace !== undefined ? String(opts.replace) : "";
        var prefix = opts.prefix ? String(opts.prefix) : "";
        var suffix = opts.suffix ? String(opts.suffix) : "";
        var base = MilExt.Utils.trim(opts.baseName || "");
        var addSeq = !!opts.addSequence;
        var startNum = MilExt.Utils.parseIntStrict(opts.startNum, 1);

        if (base) {
            name = base;
        } else if (find) {
            name = name.split(find).join(replace);
        }
        name = prefix + name + suffix;
        if (addSeq) {
            name += "_" + MilExt.Utils.pad2(startNum + index1 - 1);
        }
        return name;
    }

    function previewBatchRename(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var lg = MilExt.Guards.requireSelectedLayers(cg.comp, { requireUnlocked: false });
        if (lg.error) { return lg.error; }

        var list = lg.layers.slice(0).sort(function (a, b) { return a.index - b.index; });
        var rows = [];
        for (var i = 0; i < list.length; i++) {
            rows.push({
                from: list[i].name,
                to: computeRenamedName(list[i].name, i + 1, payload || {})
            });
        }
        return MilExt.Result.ok("Preview ready.", { rows: rows });
    }

    function batchRename(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var lg = MilExt.Guards.requireSelectedLayers(cg.comp, { requireUnlocked: false });
        if (lg.error) { return lg.error; }

        var list = lg.layers.slice(0).sort(function (a, b) { return a.index - b.index; });
        var renamed = 0;

        MilExt.Undo.run("Batch Rename", function () {
            for (var i = 0; i < list.length; i++) {
                var newName = computeRenamedName(list[i].name, i + 1, payload || {});
                if (newName && newName !== list[i].name) {
                    list[i].name = newName;
                    renamed++;
                }
            }
        });

        return MilExt.Result.ok("Renamed " + renamed + " of " + list.length + " layer(s).", { renamed: renamed });
    }

    function buildExpression(kind, opts) {
        if (kind === "loopCycle") {
            return 'loopOut("cycle");';
        }
        if (kind === "loopPingpong") {
            return 'loopOut("pingpong");';
        }
        if (kind === "loopOffset") {
            return 'loopOut("offset");';
        }
        if (kind === "wiggle") {
            var freq = MilExt.Utils.parseFloatStrict(opts.freq, 3);
            var amp = MilExt.Utils.parseFloatStrict(opts.amp, 20);
            return "wiggle(" + freq + ", " + amp + ");";
        }
        if (kind === "steadySpin") {
            var dps = MilExt.Utils.parseFloatStrict(opts.degPerSec, 90);
            return "time * " + dps + ";";
        }
        if (kind === "bounce") {
            return [
                "var amp = 0.08;",
                "var freq = 2.4;",
                "var decay = 5.0;",
                "var n = 0;",
                "if (numKeys > 0) {",
                "  n = nearestKey(time).index;",
                "  if (key(n).time > time) { n--; }",
                "}",
                "var t = (n === 0) ? 0 : (time - key(n).time);",
                "if (n > 0 && t < 1.5) {",
                "  var v = velocityAtTime(key(n).time - thisComp.frameDuration / 10);",
                "  value + v * amp * Math.sin(freq * t * 2 * Math.PI) / Math.exp(decay * t);",
                "} else {",
                "  value;",
                "}"
            ].join("\n");
        }
        if (kind === "custom") {
            return String(opts.code || "");
        }
        return "";
    }

    function applyExpression(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var opts = payload || {};
        var kind = opts.kind || "loopCycle";
        var expr = kind === "clear" ? "" : buildExpression(kind, opts);

        if (kind !== "clear" && !MilExt.Utils.trim(expr)) {
            return MilExt.Result.fail("INVALID_INPUT", "Expression is empty.");
        }

        var selProps = comp.selectedProperties || [];
        var applied = 0;
        var warnings = [];

        MilExt.Undo.run(kind === "clear" ? "Clear Expressions" : "Apply Expression", function () {
            for (var i = 0; i < selProps.length; i++) {
                var p = selProps[i];
                if (!p || p.propertyType !== PropertyType.PROPERTY || !p.canSetExpression) {
                    continue;
                }
                if (kind === "clear") {
                    p.expression = "";
                    p.expressionEnabled = false;
                } else {
                    p.expression = expr;
                    p.expressionEnabled = true;
                }
                applied++;
            }
        });

        if (applied === 0) {
            return MilExt.Result.fail("NO_SELECTION", "Select one or more properties that support expressions.", "", warnings);
        }
        return MilExt.Result.ok(
            kind === "clear"
                ? "Cleared expression on " + applied + " propert" + (applied === 1 ? "y" : "ies") + "."
                : "Applied expression to " + applied + " propert" + (applied === 1 ? "y" : "ies") + ".",
            { applied: applied },
            warnings
        );
    }

    function organizeBins() {
        if (!app.project || app.project.numItems === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", "Project panel is empty.");
        }

        var moved = 0;
        var folderNames = ["01_Comps", "02_Precomps", "03_Footage", "04_Audio", "05_Solids"];
        var folders = {};

        function getOrCreateFolder(name) {
            for (var i = 1; i <= app.project.numItems; i++) {
                var it = app.project.item(i);
                if (it instanceof FolderItem && it.name === name && it.parentFolder === app.project.rootFolder) {
                    return it;
                }
            }
            return app.project.items.addFolder(name);
        }

        MilExt.Undo.run("Organize Project Bins", function () {
            for (var f = 0; f < folderNames.length; f++) {
                folders[folderNames[f]] = getOrCreateFolder(folderNames[f]);
            }

            var items = [];
            for (var i = 1; i <= app.project.numItems; i++) {
                items.push(app.project.item(i));
            }

            for (var j = 0; j < items.length; j++) {
                var item = items[j];
                if (item instanceof FolderItem) { continue; }
                // Leave items already inside a user-organized Mil bin untouched.
                if (item.parentFolder && item.parentFolder !== app.project.rootFolder) {
                    if (MilExt.Utils.arrayContains(folderNames, item.parentFolder.name)) {
                        continue;
                    }
                }
                if (item instanceof CompItem) {
                    var targetCompFolder = (item.usedIn && item.usedIn.length > 0)
                        ? folders["02_Precomps"]
                        : folders["01_Comps"];
                    item.parentFolder = targetCompFolder;
                    moved++;
                } else if (item instanceof FootageItem) {
                    if (item.mainSource instanceof SolidSource) {
                        item.parentFolder = folders["05_Solids"];
                        moved++;
                    } else if (item.hasAudio && !item.hasVideo) {
                        item.parentFolder = folders["04_Audio"];
                        moved++;
                    } else {
                        item.parentFolder = folders["03_Footage"];
                        moved++;
                    }
                }
            }
        });

        return MilExt.Result.ok("Organized " + moved + " project item(s) into bins.", { moved: moved });
    }

    function countUnusedFootage() {
        var count = 0;
        var active = MilExt.Guards.getActiveComp();
        for (var i = 1; i <= app.project.numItems; i++) {
            var it = app.project.item(i);
            if (it === active) { continue; }
            if (it instanceof FootageItem && (!it.usedIn || it.usedIn.length === 0)) {
                count++;
            }
        }
        return MilExt.Result.ok("Found " + count + " unused footage item(s).", { count: count });
    }

    function purgeUnusedFootage() {
        var removed = 0;
        MilExt.Undo.run("Delete Unused Footage", function () {
            for (var i = app.project.numItems; i >= 1; i--) {
                var it = app.project.item(i);
                if (it instanceof FootageItem && (!it.usedIn || it.usedIn.length === 0)) {
                    try {
                        it.remove();
                        removed++;
                    } catch (e) {}
                }
            }
        });
        return MilExt.Result.ok("Removed " + removed + " unused footage item(s).", { removed: removed });
    }

    return {
        resetTransforms: resetTransforms,
        previewBatchRename: previewBatchRename,
        batchRename: batchRename,
        applyExpression: applyExpression,
        organizeBins: organizeBins,
        countUnusedFootage: countUnusedFootage,
        purgeUnusedFootage: purgeUnusedFootage
    };
}());
