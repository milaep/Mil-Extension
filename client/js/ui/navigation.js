/*
 * Mil-Extension — Tab Navigation with sliding pill indicator, directional animations & keyboard support
 */
(function (global) {
  "use strict";

  function init() {
    var bar = document.getElementById("tab-bar");
    if (!bar) { return; }
    var tabs = Array.prototype.slice.call(bar.querySelectorAll("[role='tab']"));
    var panels = Array.prototype.slice.call(document.querySelectorAll("[role='tabpanel']"));
    var currentIdx = -1;

    // Create sliding iOS-style pill indicator inside the segmented tab bar
    var indicator = document.createElement("span");
    indicator.className = "tab-indicator is-instant";
    indicator.setAttribute("aria-hidden", "true");
    bar.insertBefore(indicator, bar.firstChild);
    bar.classList.add("has-indicator");

    function getActiveTab() {
      for (var i = 0; i < tabs.length; i++) {
        if (tabs[i].getAttribute("aria-selected") === "true") {
          return tabs[i];
        }
      }
      return tabs[0] || null;
    }

    function positionIndicator(targetTab, instant) {
      var btn = targetTab || getActiveTab();
      if (!btn || !indicator) { return; }
      if (instant) {
        indicator.classList.add("is-instant");
      } else {
        indicator.classList.remove("is-instant");
      }
      indicator.style.transform = "translateX(" + btn.offsetLeft + "px)";
      indicator.style.width = btn.offsetWidth + "px";
      indicator.classList.add("is-ready");
      if (instant) {
        // Force style flush so subsequent tab switches animate cleanly
        void indicator.offsetWidth;
        indicator.classList.remove("is-instant");
      }
    }

    function activate(tabId, focusTab) {
      var nextIdx = -1;
      var activeBtn = null;
      for (var i = 0; i < tabs.length; i++) {
        var t = tabs[i];
        var isActive = t.getAttribute("data-tab") === tabId;
        if (isActive) {
          nextIdx = i;
          activeBtn = t;
        }
        t.setAttribute("aria-selected", isActive ? "true" : "false");
        t.tabIndex = isActive ? 0 : -1;
        if (isActive && focusTab) {
          t.focus();
        }
      }

      var prevIdx = currentIdx;
      var isInitial = (prevIdx === -1);
      var enterClass = isInitial
        ? "is-enter-up"
        : (nextIdx > prevIdx ? "is-enter-right" : (nextIdx < prevIdx ? "is-enter-left" : ""));

      for (var j = 0; j < panels.length; j++) {
        var p = panels[j];
        var match = p.getAttribute("data-panel") === tabId;
        p.classList.remove("is-enter-right", "is-enter-left", "is-enter-up");
        p.classList.toggle("is-active", match);
        if (match && enterClass) {
          void p.offsetWidth;
          p.classList.add(enterClass);
        }
      }

      var mainEl = document.querySelector(".panel-main");
      if (mainEl) {
        mainEl.classList.toggle("is-pinned-tab", tabId === "graph");
        if (!isInitial && nextIdx !== prevIdx) {
          mainEl.scrollTop = 0;
        }
      }
      document.body.classList.toggle("is-graph-tab", tabId === "graph");
      currentIdx = nextIdx;

      positionIndicator(activeBtn, isInitial);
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

    // Keep sliding pill aligned when resizing the AE panel or scrolling the tab bar
    window.addEventListener("resize", function () {
      positionIndicator(null, true);
    });

    if (tabs.length) {
      activate(tabs[0].getAttribute("data-tab"), false);
      if (window.requestAnimationFrame) {
        window.requestAnimationFrame(function () {
          positionIndicator(null, true);
        });
      }
    }
  }

  global.MilNav = {
    init: init
  };
}(window));
