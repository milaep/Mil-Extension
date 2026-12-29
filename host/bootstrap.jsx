/*
 * Mil-Extension — ExtendScript Entry Point & Module Loader (ES3)
 * Safe under CEP <ScriptPath>: does NOT rely on $.fileName at parse time.
 * Client bridge calls MilExt.init(extPath) with the exact CSInterface extension path.
 */
if (typeof $.global.MilExt === "undefined" || !$.global.MilExt) {
    $.global.MilExt = {};
}
var MilExt = $.global.MilExt;

MilExt._loaded = false;
MilExt._loadErrors = [];
MilExt._hostDir = null;

MilExt._loadScript = function (relativePath) {
    if (!MilExt._hostDir) {
        MilExt._loadErrors.push("Host directory not initialized for " + relativePath);
        return false;
    }
    var f = new File(MilExt._hostDir + "/" + relativePath);
    if (!f.exists) {
        MilExt._loadErrors.push("Missing script: " + f.fsName);
        return false;
    }
    try {
        $.evalFile(f);
        return true;
    } catch (err) {
        var lineStr = (err && err.line) ? (" (line " + err.line + ")") : "";
        MilExt._loadErrors.push("Error in " + relativePath + ": " + String(err) + lineStr);
        return false;
    }
};

MilExt.init = function (extBasePath) {
    try {
        var base = String(extBasePath || "").replace(/\\/g, "/").replace(/\/+$/, "");
        if (!base) {
            // Fallback only when manually run from File > Scripts
            var sf = $.fileName ? new File($.fileName) : null;
            if (sf && sf.exists && sf.parent) {
                MilExt._hostDir = sf.parent.fsName.replace(/\\/g, "/");
            }
        } else {
            MilExt._hostDir = base + "/host";
        }

        MilExt._loadErrors = [];

        if (!MilExt._hostDir) {
            return '{"ok":false,"code":"INIT_ERROR","message":"Could not determine Mil-Extension host directory.","details":"","warnings":[]}';
        }

        var coreFiles = [
            "core/json.jsx",
            "core/result.jsx",
            "core/undo.jsx",
            "core/utils.jsx",
            "core/guards.jsx"
        ];
        var i;
        for (i = 0; i < coreFiles.length; i++) {
            MilExt._loadScript(coreFiles[i]);
        }

        var moduleFiles = [
            "modules/favorites.jsx",
            "modules/graph.jsx",
            "modules/time.jsx",
            "modules/layers.jsx",
            "modules/type.jsx",
            "modules/fx.jsx",
            "modules/presets.jsx",
            "modules/tools.jsx"
        ];
        for (i = 0; i < moduleFiles.length; i++) {
            var mf = new File(MilExt._hostDir + "/" + moduleFiles[i]);
            if (mf.exists) {
                MilExt._loadScript(moduleFiles[i]);
            }
        }

        MilExt._loaded = true;

        if (MilExt.Result && MilExt.Result.ok) {
            return MilExt.Result.ok("Host initialized.", {
                hostDir: MilExt._hostDir,
                loadErrors: MilExt._loadErrors.slice(0)
            }, MilExt._loadErrors.slice(0));
        }
        return '{"ok":false,"code":"INIT_ERROR","message":"Core scripts failed to load.","details":"' +
            MilExt._loadErrors.join(" | ").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ") +
            '","warnings":[]}';
    } catch (err) {
        var msg = String(err).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ");
        var line = (err && err.line) ? err.line : "";
        return '{"ok":false,"code":"INIT_ERROR","message":"bootstrap init failed: ' + msg + '","details":"line ' + line + '","warnings":[]}';
    }
};

MilExt.core = MilExt.core || {};
MilExt.core.getStatus = function () {
    var comp = (MilExt.Guards && MilExt.Guards.getActiveComp) ? MilExt.Guards.getActiveComp() : null;
    var data = {
        hostVersion: app.version,
        hostBuild: app.buildName || "",
        projectName: (app.project && app.project.file) ? decodeURI(app.project.file.name) : "Untitled Project",
        numItems: app.project ? app.project.numItems : 0,
        loadErrors: MilExt._loadErrors ? MilExt._loadErrors.slice(0) : [],
        hasComp: !!comp,
        comp: null
    };

    if (comp) {
        var selectedKeys = 0;
        var selectedProps = comp.selectedProperties ? comp.selectedProperties.length : 0;
        if (comp.selectedProperties) {
            for (var i = 0; i < comp.selectedProperties.length; i++) {
                var p = comp.selectedProperties[i];
                if (p && p.selectedKeys && p.selectedKeys.length) {
                    selectedKeys += p.selectedKeys.length;
                }
            }
        }
        data.comp = {
            name: comp.name,
            width: comp.width,
            height: comp.height,
            frameRate: MilExt.Utils.roundTo(comp.frameRate, 3),
            duration: MilExt.Utils.roundTo(comp.duration, 4),
            durationLabel: MilExt.Utils.formatDuration(comp.duration, comp.frameRate),
            workAreaStart: MilExt.Utils.roundTo(comp.workAreaStart, 4),
            workAreaDuration: MilExt.Utils.roundTo(comp.workAreaDuration, 4),
            time: MilExt.Utils.roundTo(comp.time, 4),
            timeLabel: MilExt.Utils.formatDuration(comp.time, comp.frameRate),
            numLayers: comp.numLayers,
            selectedLayers: comp.selectedLayers.length,
            selectedProperties: selectedProps,
            selectedKeys: selectedKeys
        };
    }

    return MilExt.Result.ok("Status updated.", data, data.loadErrors);
};

/*
 * Single dispatch entry point called by client/js/bridge.js.
 * Usage: MilExt.dispatch("time.stretchKeyframes", "{...}")
 */
MilExt.dispatch = function (route, payloadJson) {
    try {
        if (!MilExt._loaded) {
            return '{"ok":false,"code":"NOT_INITIALIZED","message":"Host modules not initialized yet.","details":"","warnings":[]}';
        }
        if (!route || typeof route !== "string") {
            return MilExt.Result.fail("INVALID_INPUT", "Missing action route.");
        }
        var parts = route.split(".");
        if (parts.length !== 2) {
            return MilExt.Result.fail("INVALID_INPUT", "Invalid action route: " + route);
        }
        var modName = parts[0];
        var actionName = parts[1];
        var mod = MilExt[modName];
        if (!mod || typeof mod[actionName] !== "function") {
            return MilExt.Result.fail("API_ERROR", "Action not available: " + route);
        }
        var payload = MilExt.JSON.parse(payloadJson || "{}");
        return mod[actionName](payload);
    } catch (err) {
        if (MilExt.Result && MilExt.Result.fromError) {
            return MilExt.Result.fromError(err, "API_ERROR");
        }
        var m = String(err).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ");
        return '{"ok":false,"code":"API_ERROR","message":"' + m + '","details":"","warnings":[]}';
    }
};
