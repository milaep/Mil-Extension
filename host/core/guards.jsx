/*
 * Mil-Extension — Guards and state validators (ES3)
 */
if (typeof $.global.MilExt === "undefined" || !$.global.MilExt) {
    $.global.MilExt = {};
}

$.global.MilExt.Guards = (function () {
    function getActiveComp() {
        if (!app || !app.project) { return null; }
        var item = app.project.activeItem;
        if (item && item instanceof CompItem) {
            return item;
        }
        return null;
    }

    function requireActiveComp() {
        var comp = getActiveComp();
        if (!comp) {
            return {
                error: MilExt.Result.fail("NO_ACTIVE_COMP", "No active composition open. Select or open a comp first.")
            };
        }
        return { comp: comp };
    }

    function requireSelectedLayers(comp, options) {
        var opts = options || {};
        var minCount = opts.minCount || 1;
        var requireUnlocked = opts.requireUnlocked !== false;
        var layers = [];
        var skippedLocked = 0;

        for (var i = 0; i < comp.selectedLayers.length; i++) {
            var layer = comp.selectedLayers[i];
            if (requireUnlocked && layer.locked) {
                skippedLocked++;
                continue;
            }
            layers.push(layer);
        }

        if (layers.length < minCount) {
            if (skippedLocked > 0 && comp.selectedLayers.length >= minCount) {
                return {
                    error: MilExt.Result.fail(
                        "LOCKED_LAYER",
                        "Selected layer(s) are locked. Unlock them before running this action."
                    )
                };
            }
            return {
                error: MilExt.Result.fail(
                    "NO_SELECTION",
                    minCount > 1
                        ? "Select at least " + minCount + " layers."
                        : "No layer selected in the active composition."
                )
            };
        }

        return { layers: layers, skippedLocked: skippedLocked };
    }

    return {
        getActiveComp: getActiveComp,
        requireActiveComp: requireActiveComp,
        requireSelectedLayers: requireSelectedLayers
    };
}());
