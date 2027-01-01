/*
 * Mil-Extension — Module: FAVORITES (ES3)
 * Persistent customizable quick-action deck stored in userData/MilExtension/favorites_deck.json
 * Supports pinned tool actions, .ffx presets, and saved graph curves.
 */
if (typeof $.global.MilExt === "undefined" || !$.global.MilExt) {
    $.global.MilExt = {};
}

$.global.MilExt.favorites = (function () {
    function getDefaultItems() {
        return [
            {
                id: "time_stretch_layer",
                kind: "action",
                tag: "TIME",
                label: "Stretch Clip",
                route: "time.stretchKeyframes",
                payload: { mode: "layer", scope: "selected", timingMode: "group", snapToFrames: false }
            },
            {
                id: "layers_create_null",
                kind: "action",
                tag: "LAYER",
                label: "Null",
                route: "layers.quickCreate",
                payload: { kind: "null" }
            },
            {
                id: "layers_create_adj",
                kind: "action",
                tag: "LAYER",
                label: "Adjustment",
                route: "layers.quickCreate",
                payload: { kind: "adjustment" }
            },
            {
                id: "layers_trim_work",
                kind: "action",
                tag: "TRIM",
                label: "Work Area",
                route: "layers.trimOrFit",
                payload: { action: "workArea" }
            },
            {
                id: "layers_fit_fill",
                kind: "action",
                tag: "FIT",
                label: "Fill Frame",
                route: "layers.trimOrFit",
                payload: { action: "fitFill" }
            },
            {
                id: "layers_precomp_grp",
                kind: "action",
                tag: "LAYER",
                label: "Precomp",
                route: "layers.smartPrecompose",
                payload: { mode: "group", trim: true, moveAllAttributes: true }
            }
        ];
    }

    function getStoreFile() {
        var dir = new Folder(Folder.userData.fsName + "/MilExtension");
        if (!dir.exists) {
            dir.create();
        }
        return new File(dir.fsName + "/favorites_deck.json");
    }

    function readStore() {
        var f = getStoreFile();
        if (!f.exists) {
            return { items: getDefaultItems() };
        }
        try {
            f.encoding = "UTF-8";
            if (!f.open("r")) {
                return { items: getDefaultItems() };
            }
            var raw = f.read();
            f.close();
            var data = MilExt.JSON.parse(raw);
            if (!data || Object.prototype.toString.call(data.items) !== "[object Array]") {
                return { items: getDefaultItems() };
            }
            return data;
        } catch (err) {
            return { items: getDefaultItems() };
        }
    }

    function writeStore(store) {
        var f = getStoreFile();
        f.encoding = "UTF-8";
        if (!f.open("w")) {
            throw new Error("Could not write favorites deck: " + f.fsName);
        }
        f.write(MilExt.JSON.stringify(store));
        f.close();
    }

    function getDeck() {
        return MilExt.Result.ok("Loaded favorites.", readStore());
    }

    function addItem(payload) {
        var item = payload && payload.item ? payload.item : null;
        if (!item || !item.id || !item.label || !item.kind) {
            return MilExt.Result.fail("INVALID_INPUT", "Invalid favorite item.");
        }
        var store = readStore();
        for (var i = 0; i < store.items.length; i++) {
            if (store.items[i].id === item.id) {
                store.items[i] = item;
                writeStore(store);
                return MilExt.Result.ok("Updated '" + item.label + "' in Favorites.", store);
            }
        }
        store.items.push(item);
        writeStore(store);
        return MilExt.Result.ok("Added '" + item.label + "' to Favorites.", store);
    }

    function removeItem(payload) {
        var id = payload && payload.id ? String(payload.id) : "";
        if (!id) {
            return MilExt.Result.fail("INVALID_INPUT", "Missing favorite ID.");
        }
        var store = readStore();
        var next = [];
        var removedLabel = "";
        for (var i = 0; i < store.items.length; i++) {
            if (store.items[i].id === id) {
                removedLabel = store.items[i].label;
            } else {
                next.push(store.items[i]);
            }
        }
        store.items = next;
        writeStore(store);
        return MilExt.Result.ok("Removed '" + (removedLabel || id) + "' from Favorites.", store);
    }

    function moveItem(payload) {
        var id = payload && payload.id ? String(payload.id) : "";
        var dir = MilExt.Utils.parseIntStrict(payload && payload.dir, 0);
        if (!id || (dir !== -1 && dir !== 1)) {
            return MilExt.Result.fail("INVALID_INPUT", "Invalid move request.");
        }
        var store = readStore();
        var idx = -1;
        for (var i = 0; i < store.items.length; i++) {
            if (store.items[i].id === id) {
                idx = i;
                break;
            }
        }
        var targetIdx = idx + dir;
        if (idx === -1 || targetIdx < 0 || targetIdx >= store.items.length) {
            return MilExt.Result.ok("No move needed.", store);
        }
        var tmp = store.items[targetIdx];
        store.items[targetIdx] = store.items[idx];
        store.items[idx] = tmp;
        writeStore(store);
        return MilExt.Result.ok("Reordered Favorites.", store);
    }

    function reorderItems(payload) {
        var order = payload && payload.order ? payload.order : null;
        if (!order || Object.prototype.toString.call(order) !== "[object Array]") {
            return MilExt.Result.fail("INVALID_INPUT", "Invalid reorder list.");
        }
        var store = readStore();
        var byId = {};
        var i;
        for (i = 0; i < store.items.length; i++) {
            byId[store.items[i].id] = store.items[i];
        }
        var next = [];
        var used = {};
        for (i = 0; i < order.length; i++) {
            var oid = String(order[i]);
            if (byId[oid] && !used[oid]) {
                next.push(byId[oid]);
                used[oid] = true;
            }
        }
        for (i = 0; i < store.items.length; i++) {
            if (!used[store.items[i].id]) {
                next.push(store.items[i]);
            }
        }
        store.items = next;
        writeStore(store);
        return MilExt.Result.ok("Reordered Favorites.", store);
    }

    function resetDeck() {
        var store = { items: getDefaultItems() };
        writeStore(store);
        return MilExt.Result.ok("Reset Favorites to default tools.", store);
    }

    return {
        getDeck: getDeck,
        addItem: addItem,
        removeItem: removeItem,
        moveItem: moveItem,
        reorderItems: reorderItems,
        resetDeck: resetDeck
    };
}());
