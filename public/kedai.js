// Tabs on the demo shop admin. Without script both panels stay visible, so the form still works.
(function () {
  "use strict";
  var tabs = document.querySelectorAll('[role="tab"]');
  if (!tabs.length) return;
  function pilih(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", on ? "true" : "false");
      var panel = document.getElementById(t.getAttribute("aria-controls"));
      if (panel) panel.hidden = !on;
    });
  }
  tabs.forEach(function (t) { t.addEventListener("click", function () { pilih(t); }); });
  var awal = document.querySelector('[role="tab"][aria-selected="true"]') || tabs[0];
  pilih(awal);
})();
