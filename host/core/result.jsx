/*
 * Mil-Extension — Standardized response envelope
 */
if (typeof $.global.MilExt === "undefined" || !$.global.MilExt) {
    $.global.MilExt = {};
}

$.global.MilExt.Result = (function () {
    function ok(message, data, warnings) {
        return MilExt.JSON.stringify({
            ok: true,
            code: "OK",
            message: message || "Done.",
            data: data !== undefined ? data : null,
            warnings: warnings || []
        });
    }

    function fail(code, message, details, warnings) {
        return MilExt.JSON.stringify({
            ok: false,
            code: code || "API_ERROR",
            message: message || "Operation failed.",
            details: details ? String(details) : "",
            warnings: warnings || []
        });
    }

    function fromError(err, fallbackCode) {
        var msg = (err && err.message) ? String(err.message) : String(err);
        var line = (err && err.line) ? (" (line " + err.line + ")") : "";
        return fail(fallbackCode || "API_ERROR", msg, msg + line);
    }

    return {
        ok: ok,
        fail: fail,
        fromError: fromError
    };
}());
