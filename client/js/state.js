/*
 * Mil-Extension — Lightweight UI State Store
 */
(function (global) {
  "use strict";

  var state = {
    activeTab: "time",
    busy: false,
    status: null,
    log: []
  };

  var listeners = [];

  function notify() {
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i](state);
      } catch (err) {
        // Keep UI responsive even if a listener fails.
      }
    }
  }

  function subscribe(fn) {
    listeners.push(fn);
  }

  function setBusy(flag) {
    state.busy = !!flag;
    document.body.classList.toggle("is-busy", state.busy);
    var btns = document.querySelectorAll("[data-action-btn]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].disabled = state.busy;
    }
    notify();
  }

  function setStatus(data) {
    state.status = data;
    notify();
  }

  function setActiveTab(tabId) {
    state.activeTab = tabId;
    notify();
  }

  function addLog(level, message) {
    var now = new Date();
    function p2(n) { return n < 10 ? "0" + n : String(n); }
    var stamp = p2(now.getHours()) + ":" + p2(now.getMinutes()) + ":" + p2(now.getSeconds());
    state.log.unshift({
      time: stamp,
      level: level || "info",
      message: String(message || "")
    });
    if (state.log.length > 60) {
      state.log.length = 60;
    }
    notify();
  }

  global.MilState = {
    get: function () { return state; },
    subscribe: subscribe,
    setBusy: setBusy,
    setStatus: setStatus,
    setActiveTab: setActiveTab,
    addLog: addLog
  };
}(window));
