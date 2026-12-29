/*
 * Mil-Extension — ES3-safe JSON serializer and parser
 * Avoids relying on native JSON (absent in ExtendScript ES3).
 */
if (typeof $.global.MilExt === "undefined" || !$.global.MilExt) {
    $.global.MilExt = {};
}

$.global.MilExt.JSON = (function () {
    var escapable = /[\\\"\u0000-\u001f\u007f-\u009f\u00ad\u0600-\u0604\u070f\u17b4\u17b5\u200c-\u200f\u2028-\u202f\u2060-\u206f\ufeff\ufff0-\uffff]/g;
    var meta = {
        "\b": "\\b",
        "\t": "\\t",
        "\n": "\\n",
        "\f": "\\f",
        "\r": "\\r",
        "\"": "\\\"",
        "\\": "\\\\"
    };

    function quote(str) {
        escapable.lastIndex = 0;
        var s = String(str);
        return escapable.test(s)
            ? "\"" + s.replace(escapable, function (a) {
                var c = meta[a];
                return typeof c === "string"
                    ? c
                    : "\\u" + ("0000" + a.charCodeAt(0).toString(16)).slice(-4);
            }) + "\""
            : "\"" + s + "\"";
    }

    function isArray(v) {
        return Object.prototype.toString.call(v) === "[object Array]";
    }

    function stringifyValue(value) {
        var t = typeof value;
        if (value === null || value === undefined) {
            return "null";
        }
        if (t === "number") {
            return isFinite(value) ? String(value) : "null";
        }
        if (t === "boolean") {
            return value ? "true" : "false";
        }
        if (t === "string") {
            return quote(value);
        }
        if (t === "object") {
            if (isArray(value)) {
                var arrParts = [];
                for (var i = 0; i < value.length; i++) {
                    var item = stringifyValue(value[i]);
                    arrParts.push(item === undefined ? "null" : item);
                }
                return "[" + arrParts.join(",") + "]";
            }
            var objParts = [];
            for (var k in value) {
                if (Object.prototype.hasOwnProperty.call(value, k)) {
                    var v = value[k];
                    if (typeof v !== "function" && typeof v !== "undefined") {
                        objParts.push(quote(k) + ":" + stringifyValue(v));
                    }
                }
            }
            return "{" + objParts.join(",") + "}";
        }
        return "null";
    }

    function parse(text) {
        if (text === null || text === undefined || text === "") {
            return {};
        }
        var s = String(text);
        // Validate strict JSON grammar before evaluating in ES3.
        var stripped = s.replace(/\\(?:["\\\/bfnrt]|u[0-9a-fA-F]{4})/g, "@")
            .replace(/"[^"\\\n\r]*"|true|false|null|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?/g, "]")
            .replace(/(?:^|:|,)(?:\s*\[)+/g, "");
        if (!/^[\],:{}\s]*$/.test(stripped)) {
            throw new Error("Invalid JSON payload received by ExtendScript.");
        }
        return eval("(" + s + ")");
    }

    return {
        stringify: stringifyValue,
        parse: parse
    };
}());
