/*
 * Mil-Extension — Module 3: TYPE (ES3)
 * - Split Text Layer (chars / words / lines)
 * - Quick Title Presets (Scoreboard Header, Lower-Third, Minute Tag)
 * - Alignment & Justification
 * - Quick Text Animators (Fade & Rise, Tracking, Blur)
 */
if (typeof $.global.MilExt === "undefined" || !$.global.MilExt) {
    $.global.MilExt = {};
}

$.global.MilExt.type = (function () {
    function splitTextLayer(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp);
        if (lg.error) { return lg.error; }

        var mode = (payload && payload.mode) ? payload.mode : "words";
        var hideOriginal = !payload || payload.hideOriginal !== false;
        var created = 0;
        var warnings = [];

        MilExt.Undo.run("Split Text Layer", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                if (!(lyr instanceof TextLayer)) {
                    warnings.push("Skipped " + lyr.name + ": not a text layer.");
                    continue;
                }
                var srcTextProp = lyr.property("ADBE Text Properties").property("ADBE Text Document");
                var doc = srcTextProp.value;
                var raw = String(doc.text || "").replace(/\r\n/g, "\r").replace(/\n/g, "\r");
                if (!MilExt.Utils.trim(raw)) {
                    warnings.push("Skipped " + lyr.name + ": empty text.");
                    continue;
                }

                var pieces = [];
                if (mode === "lines") {
                    pieces = raw.split("\r");
                } else if (mode === "words") {
                    var normalized = raw.replace(/\r/g, " ");
                    var parts = normalized.split(/\s+/);
                    for (var w = 0; w < parts.length; w++) {
                        if (parts[w]) { pieces.push(parts[w]); }
                    }
                } else {
                    for (var c = 0; c < raw.length; c++) {
                        var ch = raw.charAt(c);
                        if (ch !== " " && ch !== "\r" && ch !== "\t") {
                            pieces.push(ch);
                        }
                    }
                }

                if (pieces.length < 2) {
                    warnings.push("Skipped " + lyr.name + ": fewer than 2 split segments.");
                    continue;
                }
                if (pieces.length > 80) {
                    warnings.push("Skipped " + lyr.name + ": " + pieces.length + " segments exceeds safety cap (80).");
                    continue;
                }

                var baseRect = lyr.sourceRectAtTime(comp.time, false);
                var basePos = lyr.property("ADBE Transform Group").property("ADBE Position").value;
                var baseAP = lyr.property("ADBE Transform Group").property("ADBE Anchor Point").value;
                var lineHeight = (doc.autoLeading ? (doc.fontSize * 1.2) : doc.leading);
                var cursorX = 0;
                var gap = doc.fontSize * (mode === "chars" ? 0.08 : 0.28);

                for (var p = 0; p < pieces.length; p++) {
                    var dup = lyr.duplicate();
                    dup.moveBefore(lyr);
                    dup.name = lyr.name + "_" + MilExt.Utils.pad2(p + 1) + "_" + pieces[p].substring(0, 12);
                    var dupProp = dup.property("ADBE Text Properties").property("ADBE Text Document");
                    var dupDoc = dupProp.value;
                    dupDoc.text = pieces[p];
                    dupProp.setValue(dupDoc);

                    // Approximate natural positioning inside the original bounding box.
                    var r = dup.sourceRectAtTime(comp.time, false);
                    var dupPosProp = dup.property("ADBE Transform Group").property("ADBE Position");
                    if (dupPosProp.numKeys === 0) {
                        var nx, ny;
                        if (mode === "lines") {
                            nx = basePos[0];
                            ny = basePos[1] + (p * lineHeight);
                        } else {
                            nx = basePos[0] + (baseRect.left - baseAP[0]) + cursorX - r.left;
                            ny = basePos[1];
                            cursorX += r.width + gap;
                        }
                        dupPosProp.setValue(basePos.length >= 3 ? [nx, ny, basePos[2]] : [nx, ny]);
                    }
                    dup.enabled = true;
                    created++;
                }

                if (hideOriginal) {
                    lyr.enabled = false;
                }
            }
        });

        if (created === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", warnings.length ? warnings[0] : "No text layers split.", "", warnings);
        }
        return MilExt.Result.ok("Created " + created + " split text layer(s).", { created: created }, warnings);
    }

    function applySafeFont(doc, preferredList) {
        for (var i = 0; i < preferredList.length; i++) {
            try {
                doc.font = preferredList[i];
                return preferredList[i];
            } catch (e) {}
        }
        return doc.font;
    }

    function createTitlePreset(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var kind = (payload && payload.kind) ? payload.kind : "scoreboard";
        var text = MilExt.Utils.trim(payload && payload.text ? payload.text : "");

        var createdName = "";
        MilExt.Undo.run("Create Title Preset", function () {
            var defaultText = kind === "lowerThird" ? "PLAYER NAME" : kind === "minute" ? "90+3'" : "MATCHDAY LIVE";
            var lyr = comp.layers.addText(text || defaultText);
            var prop = lyr.property("ADBE Text Properties").property("ADBE Text Document");
            var doc = prop.value;
            doc.resetCharStyle();

            if (kind === "scoreboard") {
                doc.fontSize = Math.round(comp.height * 0.06);
                doc.fillColor = [0.95, 0.95, 0.93];
                doc.tracking = 40;
                doc.justification = ParagraphJustification.CENTER_JUSTIFY;
                applySafeFont(doc, ["BarlowCondensed-Bold", "Bahnschrift-Bold", "Arial-BoldMT"]);
                lyr.name = MilExt.Utils.findUniqueLayerName(comp, "TXT_Scoreboard");
            } else if (kind === "lowerThird") {
                doc.fontSize = Math.round(comp.height * 0.042);
                doc.fillColor = [0.95, 0.95, 0.93];
                doc.tracking = 20;
                doc.justification = ParagraphJustification.LEFT_JUSTIFY;
                applySafeFont(doc, ["BarlowCondensed-Bold", "Bahnschrift-Bold", "Arial-BoldMT"]);
                lyr.name = MilExt.Utils.findUniqueLayerName(comp, "TXT_LowerThird");
            } else {
                doc.fontSize = Math.round(comp.height * 0.05);
                doc.fillColor = [0.83, 0.69, 0.22];
                doc.tracking = 15;
                doc.justification = ParagraphJustification.CENTER_JUSTIFY;
                applySafeFont(doc, ["BarlowCondensed-Bold", "Bahnschrift-Bold", "Consolas-Bold"]);
                lyr.name = MilExt.Utils.findUniqueLayerName(comp, "TXT_Minute");
            }

            prop.setValue(doc);

            // Center anchor inside text bounds and place sensibly in comp.
            var rect = lyr.sourceRectAtTime(comp.time, false);
            var tr = lyr.property("ADBE Transform Group");
            if (kind === "lowerThird") {
                tr.property("ADBE Anchor Point").setValue([rect.left, rect.top + rect.height / 2]);
                tr.property("ADBE Position").setValue([comp.width * 0.08, comp.height * 0.82]);
            } else if (kind === "minute") {
                tr.property("ADBE Anchor Point").setValue([rect.left + rect.width / 2, rect.top + rect.height / 2]);
                tr.property("ADBE Position").setValue([comp.width * 0.5, comp.height * 0.14]);
            } else {
                tr.property("ADBE Anchor Point").setValue([rect.left + rect.width / 2, rect.top + rect.height / 2]);
                tr.property("ADBE Position").setValue([comp.width * 0.5, comp.height * 0.5]);
            }
            createdName = lyr.name;
        });

        return MilExt.Result.ok("Created " + createdName + ".", { name: createdName });
    }

    function alignAndJustify(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp);
        if (lg.error) { return lg.error; }

        var action = (payload && payload.action) ? payload.action : "centerComp";
        var count = 0;
        var warnings = [];

        MilExt.Undo.run("Align / Justify Text", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                var tr = lyr.property("ADBE Transform Group");
                var pos = tr ? tr.property("ADBE Position") : null;

                if (action === "left" || action === "center" || action === "right") {
                    if (!(lyr instanceof TextLayer)) {
                        warnings.push("Skipped " + lyr.name + ": justification applies to text layers only.");
                        continue;
                    }
                    var docProp = lyr.property("ADBE Text Properties").property("ADBE Text Document");
                    var doc = docProp.value;
                    doc.justification = action === "left"
                        ? ParagraphJustification.LEFT_JUSTIFY
                        : action === "right"
                            ? ParagraphJustification.RIGHT_JUSTIFY
                            : ParagraphJustification.CENTER_JUSTIFY;
                    docProp.setValue(doc);
                    count++;
                } else if (pos && pos.numKeys === 0 && !pos.dimensionsSeparated) {
                    var pv = pos.value;
                    var nx = pv[0];
                    var ny = pv[1];
                    if (action === "centerH" || action === "centerComp") { nx = comp.width / 2; }
                    if (action === "centerV" || action === "centerComp") { ny = comp.height / 2; }
                    pos.setValue(pv.length >= 3 ? [nx, ny, pv[2]] : [nx, ny]);
                    count++;
                } else {
                    warnings.push("Skipped " + lyr.name + ": Position is keyframed or separated.");
                }
            }
        });

        if (count === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", warnings.length ? warnings[0] : "No layers updated.", "", warnings);
        }
        return MilExt.Result.ok("Updated " + count + " layer(s).", { count: count }, warnings);
    }

    function addTextAnimator(payload) {
        var cg = MilExt.Guards.requireActiveComp();
        if (cg.error) { return cg.error; }
        var comp = cg.comp;
        var lg = MilExt.Guards.requireSelectedLayers(comp);
        if (lg.error) { return lg.error; }

        var kind = (payload && payload.kind) ? payload.kind : "fadeRise";
        var durSec = MilExt.Utils.clamp(MilExt.Utils.parseFloatStrict(payload && payload.duration, 0.6), 0.05, 30);
        var count = 0;
        var warnings = [];

        MilExt.Undo.run("Add Text Animator", function () {
            for (var i = 0; i < lg.layers.length; i++) {
                var lyr = lg.layers[i];
                if (!(lyr instanceof TextLayer)) {
                    warnings.push("Skipped " + lyr.name + ": not a text layer.");
                    continue;
                }
                var animators = lyr.property("ADBE Text Properties").property("ADBE Text Animators");
                var anim = animators.addProperty("ADBE Text Animator");
                var props = anim.property("ADBE Text Animator Properties");
                var selectors = anim.property("ADBE Text Selectors");
                var sel = selectors.addProperty("ADBE Text Selector");

                if (kind === "fadeRise") {
                    anim.name = "Mil Fade & Rise";
                    props.addProperty("ADBE Text Opacity").setValue(0);
                    props.addProperty("ADBE Text Position 3D").setValue([0, 48, 0]);
                } else if (kind === "trackIn") {
                    anim.name = "Mil Track In";
                    props.addProperty("ADBE Text Opacity").setValue(0);
                    props.addProperty("ADBE Text Tracking Amount").setValue(60);
                } else {
                    anim.name = "Mil Blur Reveal";
                    props.addProperty("ADBE Text Opacity").setValue(0);
                    props.addProperty("ADBE Text Blur").setValue([24, 24]);
                }

                var startProp = sel.property("ADBE Text Percent Start");
                var t0 = lyr.inPoint;
                var t1 = Math.min(lyr.inPoint + durSec, lyr.outPoint);
                if (t1 <= t0 + 0.01) { t1 = t0 + durSec; }
                startProp.setValueAtTime(t0, 0);
                startProp.setValueAtTime(t1, 100);
                try {
                    var easeIn = [new KeyframeEase(0, 75)];
                    var easeOut = [new KeyframeEase(0, 25)];
                    startProp.setInterpolationTypeAtKey(1, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
                    startProp.setInterpolationTypeAtKey(2, KeyframeInterpolationType.BEZIER, KeyframeInterpolationType.BEZIER);
                    startProp.setTemporalEaseAtKey(1, easeIn, easeOut);
                    startProp.setTemporalEaseAtKey(2, [new KeyframeEase(0, 80)], [new KeyframeEase(0, 20)]);
                } catch (e) {}
                count++;
            }
        });

        if (count === 0) {
            return MilExt.Result.fail("INVALID_SELECTION", warnings.length ? warnings[0] : "Select a text layer.", "", warnings);
        }
        return MilExt.Result.ok("Added animator to " + count + " text layer(s).", { count: count }, warnings);
    }

    return {
        splitTextLayer: splitTextLayer,
        createTitlePreset: createTitlePreset,
        alignAndJustify: alignAndJustify,
        addTextAnimator: addTextAnimator
    };
}());
