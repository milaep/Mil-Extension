/*
 * Mil-Extension — ES3 Utility helpers & cross-version feature detection
 */
if (typeof $.global.MilExt === "undefined" || !$.global.MilExt) {
    $.global.MilExt = {};
}

$.global.MilExt.Utils = (function () {
    function trim(str) {
        return String(str || "").replace(/^\s+|\s+$/g, "");
    }

    function isFiniteNumber(v) {
        return typeof v === "number" && isFinite(v);
    }

    function clamp(val, minVal, maxVal) {
        if (val < minVal) { return minVal; }
        if (val > maxVal) { return maxVal; }
        return val;
    }

    function roundTo(val, decimals) {
        var factor = Math.pow(10, decimals || 0);
        return Math.round(val * factor) / factor;
    }

    function pad2(n) {
        var s = String(Math.floor(Math.abs(n)));
        return s.length < 2 ? "0" + s : s;
    }

    function formatDuration(seconds, fps) {
        var s = isFiniteNumber(seconds) && seconds >= 0 ? seconds : 0;
        var mins = Math.floor(s / 60);
        var secs = Math.floor(s % 60);
        var frames = fps > 0 ? Math.floor((s - Math.floor(s)) * fps + 0.0001) : 0;
        return pad2(mins) + ":" + pad2(secs) + ":" + pad2(frames);
    }

    function arrayContains(arr, target) {
        for (var i = 0; i < arr.length; i++) {
            if (arr[i] === target) { return true; }
        }
        return false;
    }

    function parseFloatStrict(v, fallback) {
        var n = parseFloat(v);
        if (isNaN(n) || !isFinite(n)) {
            return fallback;
        }
        return n;
    }

    function parseIntStrict(v, fallback) {
        var n = parseInt(v, 10);
        if (isNaN(n) || !isFinite(n)) {
            return fallback;
        }
        return n;
    }

    function getHostMajorVersion() {
        var v = parseFloat(app.version);
        return isNaN(v) ? 0 : Math.floor(v);
    }

    function supportsKeyLabel(prop) {
        return prop && typeof prop.keyLabel === "function" && typeof prop.setLabelAtKey === "function";
    }

    function getLayerTypeLabel(layer) {
        if (!layer) { return "unknown"; }
        if (layer instanceof TextLayer) { return "text"; }
        if (layer instanceof ShapeLayer) { return "shape"; }
        if (layer instanceof CameraLayer) { return "camera"; }
        if (layer instanceof LightLayer) { return "light"; }
        if (layer instanceof AVLayer) {
            if (layer.nullLayer) { return "null"; }
            if (layer.adjustmentLayer) { return "adjustment"; }
            if (layer.source && layer.source instanceof CompItem) { return "precomp"; }
            if (layer.source && layer.source.mainSource && layer.source.mainSource instanceof SolidSource) { return "solid"; }
            return "footage";
        }
        return "layer";
    }

    function findUniqueCompName(baseName) {
        var existing = {};
        for (var i = 1; i <= app.project.numItems; i++) {
            existing[app.project.item(i).name] = true;
        }
        if (!existing[baseName]) { return baseName; }
        var idx = 2;
        while (existing[baseName + " " + idx]) {
            idx++;
        }
        return baseName + " " + idx;
    }

    function findUniqueLayerName(comp, baseName) {
        var existing = {};
        for (var i = 1; i <= comp.numLayers; i++) {
            existing[comp.layer(i).name] = true;
        }
        if (!existing[baseName]) { return baseName; }
        var idx = 2;
        while (existing[baseName + " " + idx]) {
            idx++;
        }
        return baseName + " " + idx;
    }

    return {
        trim: trim,
        isFiniteNumber: isFiniteNumber,
        clamp: clamp,
        roundTo: roundTo,
        pad2: pad2,
        formatDuration: formatDuration,
        arrayContains: arrayContains,
        parseFloatStrict: parseFloatStrict,
        parseIntStrict: parseIntStrict,
        getHostMajorVersion: getHostMajorVersion,
        supportsKeyLabel: supportsKeyLabel,
        getLayerTypeLabel: getLayerTypeLabel,
        findUniqueCompName: findUniqueCompName,
        findUniqueLayerName: findUniqueLayerName
    };
}());
