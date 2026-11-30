/* The Penny Table: Savings goal planner. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="savings-goal"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>Your goal</h2>\n      <div class=\"fields2\">\n        <div class=\"fld\"><label for=\"goal\">Goal</label><div class=\"money\"><span>$</span><input id=\"goal\" inputmode=\"decimal\" value=\"1500\"></div></div>\n        <div class=\"fld\"><label for=\"saved\">Saved so far</label><div class=\"money\"><span>$</span><input id=\"saved\" inputmode=\"decimal\" value=\"200\"></div></div>\n      </div>\n      <div class=\"seg-wrap\">\n        <p id=\"m-label\" style=\"font-weight:700;margin:0 0 8px\">What do you want to know?</p>\n        <div class=\"seg\" role=\"group\" aria-labelledby=\"m-label\">\n          <button type=\"button\" data-mode=\"time\" aria-pressed=\"true\">When I&rsquo;ll get there</button>\n          <button type=\"button\" data-mode=\"amount\" aria-pressed=\"false\">How much to save</button>\n        </div>\n      </div>\n      <div class=\"fields2\">\n        <div class=\"fld\" id=\"dep-box\"><label for=\"dep\">I can save</label><div class=\"money\"><span>$</span><input id=\"dep\" inputmode=\"decimal\" value=\"40\"></div></div>\n        <div class=\"fld\" id=\"date-box\" hidden><label for=\"by\">By this date</label><input type=\"date\" id=\"by\"></div>\n        <div class=\"fld\"><label for=\"often\">How often</label><select id=\"often\"><option value=\"52\">Every week</option><option value=\"26\">Every 2 weeks</option><option value=\"12\">Every month</option></select></div>\n      </div>\n      <div class=\"fld\" style=\"max-width:260px\"><label for=\"apy\">Interest rate (APY %), optional</label><div class=\"money\"><span>%</span><input id=\"apy\" inputmode=\"decimal\" value=\"0\"></div></div>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Savings goal</span><span data-today></span></div>\n      <div class=\"sub\" id=\"head-sub\"></div>\n      <div class=\"big-date\" id=\"head\">&ndash;</div>\n      <div class=\"sub\" id=\"head-2\"></div>\n      <div class=\"row\"><span>Goal</span><span class=\"num\" id=\"r-goal\"></span></div>\n      <div class=\"row\"><span>Still to save</span><span class=\"num\" id=\"r-left\"></span></div>\n      <div class=\"row\"><span>Interest earned</span><span class=\"num good\" id=\"r-int\"></span></div>\n      <div class=\"row total\"><span id=\"r-last-label\"></span><span class=\"num\" id=\"r-last\"></span></div>\n      <div id=\"warn\"></div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my plan (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV</button>\n      </div>\n      <p class=\"not-advice\">For education, not financial advice. Interest rates can change.</p>\n    </div>\n  </aside>\n</div>\n";
})();
// Shared helpers for every tool. Runs in the browser only; nothing is sent or saved.
(function (root) {
  var PT = root.PT = root.PT || {};
  PT.num = function (v) { var n = parseFloat(String(v == null ? "" : v).replace(/[^0-9.\-]/g, "")); return isFinite(n) ? n : 0; };
  PT.money = function (n, cents) {
    var neg = n < 0; n = Math.abs(n);
    var s = n.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
    return (neg ? "-$" : "$") + s;
  };
  PT.esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  PT.monthName = function (offset) { var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + offset); return d.toLocaleDateString("en-US", { month: "long", year: "numeric" }); };
  PT.dateIn = function (days) { var d = new Date(); d.setDate(d.getDate() + days); return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); };
  PT.today = function () { return new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); };
  PT.duration = function (months) {
    var y = Math.floor(months / 12), m = months % 12, out = [];
    if (y) out.push(y + (y === 1 ? " year" : " years"));
    if (m || !y) out.push(m + (m === 1 ? " month" : " months"));
    return out.join(", ");
  };
  // Builds a CSV in the browser and hands it to the person as a download.
  PT.csv = function (filename, rows) {
    var text = rows.map(function (r) {
      return r.map(function (c) { c = c == null ? "" : String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(",");
    }).join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  PT.bindPrint = function () {
    document.querySelectorAll("[data-print]").forEach(function (b) { b.addEventListener("click", function () { window.print(); }); });
  };
  // Simple line chart as inline SVG. series: [{values, color, dash}]
  PT.lineChart = function (el, series, opts) {
    opts = opts || {};
    var W = Math.max(300, Math.round(el.clientWidth || 640)), H = W < 500 ? 220 : 240, p = W < 500 ? 58 : 64, fs = 13;
    var n = Math.max.apply(null, series.map(function (s) { return s.values.length; })) - 1 || 1;
    var top = Math.max.apply(null, series.map(function (s) { return Math.max.apply(null, s.values); })) || 1;
    var x = function (i) { return p + (W - p - 10) * i / n; }, y = function (v) { return 12 + (H - 12 - p) * (1 - v / top); };
    var path = function (h) { return h.map(function (v, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); }).join(" "); };
    var perYear = (W - p - 10) / (n / 12), step = 12 * Math.max(1, Math.ceil(46 / perYear)), g = "";
    for (var m = step; m <= n; m += step) g += '<line x1="' + x(m) + '" x2="' + x(m) + '" y1="12" y2="' + (H - p) + '" stroke="#E4DCCB"/><text x="' + x(m) + '" y="' + (H - p + 18) + '" font-size="' + fs + '" text-anchor="middle" fill="#4A4F63" font-family="IBM Plex Mono,ui-monospace,Menlo,monospace">yr ' + (m / 12) + '</text>';
    var lines = series.map(function (s) { return '<path d="' + path(s.values) + '" fill="none" stroke="' + s.color + '" stroke-width="' + (s.dash ? 2 : 3.5) + '"' + (s.dash ? ' stroke-dasharray="6 5"' : "") + ' stroke-linejoin="round"/>'; }).join("");
    el.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" aria-hidden="true">' + g + '<line x1="' + p + '" x2="' + (W - 10) + '" y1="' + (H - p) + '" y2="' + (H - p) + '" stroke="#1E2233"/><text x="' + (p - 6) + '" y="18" font-size="' + fs + '" text-anchor="end" fill="#4A4F63" font-family="IBM Plex Mono,ui-monospace,Menlo,monospace">' + PT.money(top) + "</text>" + lines + "</svg>";
  };
  // Editable rows (name + fields + remove), used by the list-style tools.
  // fields: [{k, label, type: "text" | "num" | "select" | "date", options: [[value, label]]}]
  var rowUid = 0;
  PT.rows = function (box, items, fields, opts) {
    opts = opts || {};
    var add = document.createElement("button");
    add.type = "button"; add.className = "add"; add.textContent = opts.addLabel || "+ Add a row";
    box.parentNode.insertBefore(add, box.nextSibling);
    function cell(f, it, id) {
      var v = it[f.k] == null ? "" : it[f.k], lab = '<label for="' + id + '">' + f.label + "</label>";
      if (f.type === "select") return "<div>" + lab + '<select id="' + id + '" data-k="' + f.k + '">' + f.options.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(v) ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></div>";
      if (f.type === "text") return '<div class="nm">' + lab + '<input type="text" id="' + id + '" value="' + PT.esc(v) + '" data-k="' + f.k + '"></div>';
      if (f.type === "date") return "<div>" + lab + '<input type="date" id="' + id + '" value="' + PT.esc(v) + '" data-k="' + f.k + '"></div>';
      return "<div>" + lab + '<input id="' + id + '" inputmode="decimal" value="' + PT.esc(v) + '" data-k="' + f.k + '"></div>';
    }
    function draw() {
      box.innerHTML = items.map(function (it, i) {
        var nameK = fields[0].k;
        return '<div class="line ' + (opts.cls || "") + '" data-i="' + i + '">' + fields.map(function (f) { return cell(f, it, "r" + (rowUid++)); }).join("") +
          '<button class="rm" type="button" aria-label="Remove ' + PT.esc(it[nameK] || "row") + '" data-rm>&times;</button></div>';
      }).join("");
    }
    box.addEventListener("input", function (e) {
      var row = e.target.closest(".line"), k = e.target.dataset.k; if (!row || !k) return;
      var f = fields.filter(function (x) { return x.k === k; })[0];
      items[+row.dataset.i][k] = f && f.type === "num" ? PT.num(e.target.value) : e.target.value;
      if (opts.onChange) opts.onChange();
    });
    box.addEventListener("change", function (e) { if (e.target.tagName === "SELECT" && opts.redrawOnSelect) { draw(); } });
    box.addEventListener("click", function (e) {
      if (!e.target.hasAttribute("data-rm")) return;
      items.splice(+e.target.closest(".line").dataset.i, 1); draw(); if (opts.onChange) opts.onChange();
    });
    add.addEventListener("click", function () {
      var nb = opts.blank ? opts.blank() : {}; if (!nb) return; items.push(nb); draw(); if (opts.onChange) opts.onChange();
      var t = box.lastElementChild && box.lastElementChild.querySelector("input"); if (t) t.focus();
    });
    draw();
    return { draw: draw };
  };
  // Free-help line shown inside a result when the numbers look hard (Reviewer, 29 Nov: crisis links first).
  PT.help = function (kind) {
    var L = {
      cash: 'Can&rsquo;t cover it? <a href="https://www.211.org/">211</a> can point you to local help with food, rent and bills. Many utilities and lenders will move a due date if you call before it&rsquo;s late.',
      debt: 'Behind or stuck? <a href="https://www.nfcc.org/">A nonprofit credit counselor</a> can help for free or low cost. Be wary of anyone who charges up front to &ldquo;settle&rdquo; debt.',
      card: 'You can ask your card company for a lower rate or a hardship plan. <a href="https://www.nfcc.org/">A nonprofit credit counselor</a> can also help for free or low cost.',
      rent: 'Rent this high for your pay is hard to keep up with. <a href="https://www.211.org/">211</a> can connect you with local rental help.'
    };
    return '<p class="help-in">' + L[kind] + "</p>";
  };
  PT.pct = function (n, d) { return (Math.round(n * (d == null ? 1 : Math.pow(10, d))) / (d == null ? 1 : Math.pow(10, d))).toFixed(d == null ? 0 : d) + "%"; };
  PT.daysUntil = function (iso) { if (!iso) return null; var p = iso.split("-"), t = new Date(+p[0], +p[1] - 1, +p[2]), n = new Date(); n.setHours(0, 0, 0, 0); return Math.round((t - n) / 864e5); };
  PT.isoIn = function (days) { var d = new Date(); d.setDate(d.getDate() + days); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  document.addEventListener("DOMContentLoaded", function () {
    PT.bindPrint();
    document.querySelectorAll("[data-today]").forEach(function (e) { e.textContent = PT.today(); });
  });
})(window);

// Savings goal: how long at a set amount, or how much to reach it by a date. Runs in the browser only.
// APY is turned into a rate per deposit period: (1 + APY)^(1/n) - 1, deposits at the end of each period.
(function (root) {
  function rate(apy, n) { return apy > 0 ? Math.pow(1 + apy / 100, 1 / n) - 1 : 0; }
  function fv(saved, dep, i, N) { return i ? saved * Math.pow(1 + i, N) + dep * (Math.pow(1 + i, N) - 1) / i : saved + dep * N; }
  // How many periods until the goal is reached.
  function periodsTo(o) {
    var goal = +o.goal || 0, saved = +o.saved || 0, dep = +o.deposit || 0, i = rate(+o.apy || 0, o.perYear || 12);
    if (saved >= goal) return { periods: 0, reached: true };
    if (dep <= 0 && i <= 0) return { periods: null };
    var N = i ? Math.log((goal * i + dep) / (saved * i + dep)) / Math.log(1 + i) : (goal - saved) / dep;
    N = Math.ceil(N - 1e-9);
    var end = fv(saved, dep, i, N);
    return { periods: N, end: Math.round(end * 100) / 100, deposits: Math.round(dep * N * 100) / 100, interest: Math.round((end - saved - dep * N) * 100) / 100 };
  }
  // Deposit needed each period to reach the goal in N periods.
  function depositFor(o) {
    var goal = +o.goal || 0, saved = +o.saved || 0, N = Math.max(1, Math.round(+o.periods || 1)), i = rate(+o.apy || 0, o.perYear || 12);
    var grow = i ? saved * Math.pow(1 + i, N) : saved;
    var need = goal - grow;
    if (need <= 0) return { deposit: 0, reached: true };
    var dep = i ? need * i / (Math.pow(1 + i, N) - 1) : need / N;
    return { deposit: Math.round(dep * 100) / 100, interest: Math.round((goal - saved - dep * N) * 100) / 100 };
  }
  root.PT = root.PT || {};
  root.PT.goal = { periodsTo: periodsTo, depositFor: depositFor, fv: fv, rate: rate };
})(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); }, mode = "time", last = null;
  var WORD = { 52: ["week", "weeks"], 26: ["2 weeks", "2-week periods"], 12: ["month", "months"] };
  $("by").value = PT.isoIn(182);
  document.querySelector(".seg").addEventListener("click", function (e) {
    var m = e.target.dataset.mode; if (!m) return; mode = m;
    document.querySelectorAll(".seg button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.mode === m); });
    $("dep-box").hidden = m !== "time"; $("date-box").hidden = m !== "amount"; calc();
  });
  document.querySelector(".inputs").addEventListener("input", calc);
  function calc() {
    var goal = PT.num($("goal").value), saved = PT.num($("saved").value), n = +$("often").value, apy = PT.num($("apy").value);
    var days = n === 52 ? 7 : n === 26 ? 14 : 365 / 12, warn = "";
    $("r-goal").textContent = PT.money(goal);
    $("r-left").textContent = PT.money(Math.max(0, goal - saved));
    if (mode === "time") {
      var dep = PT.num($("dep").value), r = PT.goal.periodsTo({ goal: goal, saved: saved, deposit: dep, perYear: n, apy: apy });
      $("head-sub").textContent = r.reached ? "You&rsquo;re already there".replace("&rsquo;", "’") : "You reach it around";
      if (r.reached) { $("head").textContent = "Goal met"; $("head-2").textContent = ""; }
      else if (r.periods === null) { $("head").textContent = "–"; $("head-2").textContent = "Add an amount to save."; }
      else { $("head").textContent = PT.dateIn(Math.round(r.periods * days)); $("head-2").textContent = r.periods + " " + WORD[n][r.periods === 1 ? 0 : 1] + " of " + PT.money(dep, dep % 1 !== 0); }
      $("r-int").textContent = PT.money(r.interest || 0, true);
      $("r-last-label").textContent = "You put in"; $("r-last").textContent = PT.money(r.deposits || 0);
      last = { mode: mode, dep: dep, periods: r.periods || 0, saved: saved, n: n, apy: apy, goal: goal };
      if (r.periods > n * 10) warn = '<div class="warn">That&rsquo;s more than 10 years. A bigger amount or a smaller first goal may feel better.</div>';
    } else {
      var N = Math.max(1, Math.floor((PT.daysUntil($("by").value) || 0) / days + 1e-9)), q = PT.goal.depositFor({ goal: goal, saved: saved, periods: N, perYear: n, apy: apy });
      $("head-sub").textContent = "Save each " + WORD[n][0];
      $("head").textContent = q.reached ? "Nothing more" : PT.money(q.deposit, true);
      $("head-2").textContent = N + " " + WORD[n][N === 1 ? 0 : 1] + " until " + PT.dateIn(Math.round(N * days));
      $("r-int").textContent = PT.money(q.interest || 0, true);
      $("r-last-label").textContent = "About per month"; $("r-last").textContent = PT.money((q.deposit || 0) * n / 12, true);
      last = { mode: mode, dep: q.deposit || 0, periods: N, saved: saved, n: n, apy: apy, goal: goal };
      if ((PT.daysUntil($("by").value) || 0) < days) warn = '<div class="warn">Pick a date at least one ' + WORD[n][0] + " away.</div>";
    }
    $("warn").innerHTML = warn;
  }
  $("csv").onclick = function () {
    if (!last) return;
    var rows = [["period", "date", "deposit", "interest", "balance"]], i = PT.goal.rate(last.apy, last.n), bal = last.saved, days = last.n === 52 ? 7 : last.n === 26 ? 14 : 365 / 12;
    for (var k = 1; k <= Math.min(last.periods, 1040); k++) {
      var int = bal * i; bal += int + last.dep;
      rows.push([k, PT.dateIn(Math.round(k * days)), last.dep.toFixed(2), int.toFixed(2), bal.toFixed(2)]);
    }
    PT.csv("savings-goal.csv", rows);
  };
  calc();
})();
