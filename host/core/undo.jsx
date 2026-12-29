/*
 * Mil-Extension — Safe Undo Group wrapper (ES3)
 */
if (typeof $.global.MilExt === "undefined" || !$.global.MilExt) {
    $.global.MilExt = {};
}

$.global.MilExt.Undo = (function () {
    function run(label, fn) {
        var started = false;
        try {
            app.beginUndoGroup("Mil: " + (label || "Action"));
            started = true;
            return fn();
        } finally {
            if (started) {
                try {
                    app.endUndoGroup();
                } catch (endErr) {
                    // Never mask the original exception during cleanup.
                }
            }
        }
    }

    return {
        run: run
    };
}());
