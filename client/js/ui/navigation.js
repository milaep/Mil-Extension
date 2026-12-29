/*
 * Mil-Extension — Tab Navigation with keyboard support
 */
(function (global) {
  "use strict";

  function init() {
    var bar = document.getElementById("tab-bar");
    if (!bar) { return; }
    var tabs = Array.prototype.slice.call(bar.querySelectorAll("[role='tab']"));
    var panels = Array.prototype.slice.call(document.querySelectorAll("[role='tabpanel']"));

    function activate(tabId, focusTab) {
      for (var i = 0; i < tabs.length; i++) {
        var t = tabs[i];
        var isActive = t.getAttribute("data-tab") === tabId;
        t.setAttribute("aria-selected", isActive ? "true" : "false");
        t.tabIndex = isActive ? 0 : -1;
        if (isActive && focusTab) {
          t.focus();
        }
      }
      for (var j = 0; j < panels.length; j++) {
        var p = panels[j];
        var match = p.getAttribute("data-panel") === tabId;
        p.classList.toggle("is-active", match);
      }
      var mainEl = document.querySelector(".panel-main");
      if (mainEl) {
        mainEl.classList.toggle("is-pinned-tab", tabId === "graph");
      }
      document.body.classList.toggle("is-graph-tab", tabId === "graph");
      global.MilState.setActiveTab(tabId);
    }

    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener("click", function () {
        activate(this.getAttribute("data-tab"), false);
      });
      tabs[i].addEventListener("keydown", function (ev) {
        var idx = tabs.indexOf(this);
        if (ev.key === "ArrowRight") {
          ev.preventDefault();
          activate(tabs[(idx + 1) % tabs.length].getAttribute("data-tab"), true);
        } else if (ev.key === "ArrowLeft") {
          ev.preventDefault();
          activate(tabs[(idx - 1 + tabs.length) % tabs.length].getAttribute("data-tab"), true);
        }
      });
    }

    if (tabs.length) {
      activate(tabs[0].getAttribute("data-tab"), false);
    }
  }

  global.MilNav = {
    init: init
  };
}(window));
