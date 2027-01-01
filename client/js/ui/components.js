/*
 * Mil-Extension — Reusable UI Helpers (Feedback, Log, Confirm Modal, Action Runner)
 */
(function (global) {
  "use strict";

  var confirmResolve = null;

  function el(id) {
    return document.getElementById(id);
  }

  function showStatus(text, level) {
    var msgEl = el("status-msg");
    if (!msgEl) { return; }
    msgEl.textContent = text;
    msgEl.classList.remove("is-muted", "is-error");
    if (level === "error") {
      msgEl.classList.add("is-error");
    } else if (level === "muted") {
      msgEl.classList.add("is-muted");
    }
  }

  function renderLog(entries) {
    var drawer = el("log-drawer");
    if (!drawer) { return; }
    drawer.innerHTML = "";
    if (!entries.length) {
      var empty = document.createElement("div");
      empty.className = "log-entry";
      empty.textContent = "No actions yet.";
      drawer.appendChild(empty);
      return;
    }
    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      var row = document.createElement("div");
      row.className = "log-entry" + (entry.level === "error" ? " is-error" : entry.level === "warn" ? " is-warn" : entry.level === "ok" ? " is-ok" : "");
      var timeSpan = document.createElement("span");
      timeSpan.className = "log-time";
      timeSpan.textContent = entry.time;
      var textSpan = document.createElement("span");
      textSpan.className = "log-text";
      textSpan.textContent = entry.message;
      row.appendChild(timeSpan);
      row.appendChild(textSpan);
      drawer.appendChild(row);
    }
  }

  function confirmDialog(options) {
    var opts = options || {};
    var backdrop = el("confirm-modal");
    el("confirm-title").textContent = opts.title || "Confirm Action";
    el("confirm-body").textContent = opts.body || "Proceed with this action?";
    var okBtn = el("confirm-ok");
    okBtn.textContent = opts.confirmLabel || "Confirm";
    okBtn.className = "btn btn--sm " + (opts.danger ? "btn--danger" : "btn--primary");
    backdrop.classList.add("is-open");
    okBtn.focus();

    return new Promise(function (resolve) {
      confirmResolve = resolve;
    });
  }

  function closeConfirm(result) {
    var backdrop = el("confirm-modal");
    if (backdrop) {
      backdrop.classList.remove("is-open");
    }
    if (confirmResolve) {
      var fn = confirmResolve;
      confirmResolve = null;
      fn(!!result);
    }
  }

  function wireConfirmModal() {
    var okBtn = el("confirm-ok");
    var cancelBtn = el("confirm-cancel");
    var backdrop = el("confirm-modal");
    if (okBtn) {
      okBtn.addEventListener("click", function () { closeConfirm(true); });
    }
    if (cancelBtn) {
      cancelBtn.addEventListener("click", function () { closeConfirm(false); });
    }
    if (backdrop) {
      backdrop.addEventListener("click", function (ev) {
        if (ev.target === backdrop) { closeConfirm(false); }
      });
    }
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && backdrop && backdrop.classList.contains("is-open")) {
        closeConfirm(false);
      }
    });
  }

  function runAction(route, payload, opts) {
    var options = opts || {};
    if (global.MilState.get().busy) {
      return Promise.resolve(null);
    }
    global.MilState.setBusy(true);
    showStatus(options.pendingText || "Running...", "muted");

    return global.MilBridge.invoke(route, payload)
      .then(function (res) {
        var msg = res.message || "Done.";
        showStatus(msg, "ok");
        global.MilState.addLog("ok", msg);
        if (res.warnings && res.warnings.length) {
          for (var i = 0; i < res.warnings.length; i++) {
            global.MilState.addLog("warn", "Warning: " + res.warnings[i]);
          }
          showStatus(msg + " (" + res.warnings.length + " warning" + (res.warnings.length === 1 ? "" : "s") + ")", "ok");
        }
        if (options.skipRefresh !== true && typeof global.MilAppRefresh === "function") {
          return global.MilAppRefresh(true).then(function () { return res; });
        }
        return res;
      })
      .catch(function (err) {
        var msg = (err && err.message) ? err.message : "Operation failed.";
        var code = (err && err.code) ? "[" + err.code + "] " : "";
        showStatus(msg, "error");
        global.MilState.addLog("error", code + msg + (err && err.details ? " — " + err.details : ""));
        return null;
      })
      .then(function (result) {
        global.MilState.setBusy(false);
        return result;
      });
  }

  function bindSegmented(containerId, onChange) {
    var box = el(containerId);
    if (!box) { return null; }
    var btns = box.querySelectorAll(".seg-btn");
    function setValue(val) {
      for (var i = 0; i < btns.length; i++) {
        var active = btns[i].getAttribute("data-value") === val;
        btns[i].classList.toggle("is-active", active);
        btns[i].setAttribute("aria-pressed", active ? "true" : "false");
      }
      if (typeof onChange === "function") {
        onChange(val);
      }
    }
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function () {
        setValue(this.getAttribute("data-value"));
      });
    }
    return {
      getValue: function () {
        var active = box.querySelector(".seg-btn.is-active");
        return active ? active.getAttribute("data-value") : "";
      },
      setValue: setValue
    };
  }

  var activeMenuEl = null;

  function closeContextMenu() {
    if (activeMenuEl && activeMenuEl.parentNode) {
      activeMenuEl.parentNode.removeChild(activeMenuEl);
    }
    activeMenuEl = null;
  }

  function showContextMenu(x, y, items) {
    closeContextMenu();
    if (!items || !items.length) { return; }

    var menu = document.createElement("div");
    menu.className = "ctx-menu";
    menu.setAttribute("role", "menu");

    for (var i = 0; i < items.length; i++) {
      (function (entry) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ctx-item" + (entry.danger ? " is-danger" : "");
        btn.setAttribute("role", "menuitem");
        btn.textContent = entry.label;
        btn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          closeContextMenu();
          if (typeof entry.onClick === "function") {
            entry.onClick();
          }
        });
        menu.appendChild(btn);
      }(items[i]));
    }

    document.body.appendChild(menu);
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var rect = menu.getBoundingClientRect();
    var left = Math.min(x, Math.max(4, vw - rect.width - 4));
    var top = Math.min(y, Math.max(4, vh - rect.height - 4));
    menu.style.left = left + "px";
    menu.style.top = top + "px";
    activeMenuEl = menu;
  }

  document.addEventListener("click", closeContextMenu);
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { closeContextMenu(); }
  });
  window.addEventListener("blur", closeContextMenu);

  global.MilUI = {
    el: el,
    showStatus: showStatus,
    renderLog: renderLog,
    confirmDialog: confirmDialog,
    wireConfirmModal: wireConfirmModal,
    runAction: runAction,
    bindSegmented: bindSegmented,
    showContextMenu: showContextMenu,
    closeContextMenu: closeContextMenu,
    modules: {}
  };
}(window));
