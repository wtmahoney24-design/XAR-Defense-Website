// Loads data/projections.json and fills the Projection Log table.
(function () {
  "use strict";

  var body = document.getElementById("log-body");
  if (!body) return;

  function cell(text, className) {
    var td = document.createElement("td");
    td.textContent = text;
    if (className) td.className = className;
    return td;
  }

  function message(text) {
    body.textContent = "";
    var tr = document.createElement("tr");
    var td = cell(text, "empty");
    td.colSpan = 6;
    tr.appendChild(td);
    body.appendChild(tr);
  }

  function isNum(v) {
    return typeof v === "number" && isFinite(v);
  }

  function money(v) {
    return isNum(v) ? "$" + v.toFixed(2) : "Pending";
  }

  function error(projected, actual) {
    if (!isNum(projected) || !isNum(actual) || projected === 0) return "Pending";
    var diff = actual - projected;
    var pct = (diff / projected) * 100;
    var sign = diff > 0 ? "+" : diff < 0 ? "−" : "";
    return sign + "$" + Math.abs(diff).toFixed(2) + " (" + sign + Math.abs(pct).toFixed(1) + "%)";
  }

  fetch("data/projections.json", { cache: "no-cache" })
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (data) {
      var rows = (data && Array.isArray(data.projections)) ? data.projections : [];
      if (rows.length === 0) {
        message("No projections logged yet. [First entries coming in Phase 5]");
        return;
      }
      body.textContent = "";
      rows.forEach(function (r) {
        var tr = document.createElement("tr");
        tr.appendChild(cell(r.date_logged || ""));
        tr.appendChild(cell(r.model || ""));
        tr.appendChild(cell(r.horizon || ""));
        tr.appendChild(cell(money(r.projected_price), "num"));
        tr.appendChild(cell(money(r.actual_price), "num"));
        tr.appendChild(cell(error(r.projected_price, r.actual_price), "num"));
        body.appendChild(tr);
      });
    })
    .catch(function () {
      message("The projection log could not be loaded. If you opened this file directly, preview the site through a local server (see the README).");
    });
})();
