/* The Penny Table: Personal inflation calculator. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="personal-inflation"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>Your usual prices</h2>\n      <p class=\"hint\">Old receipts, bank statements and past bills help. Example numbers are filled in.</p>\n      <div class=\"grid-rows\" id=\"items\"></div>\n    </div>\n    <div class=\"panel\" style=\"margin-top:22px\">\n      <h2 style=\"font-size:22px\">Official price changes</h2>\n      <p class=\"hint\" id=\"cpi-when\"></p>\n      <table class=\"sched\"><thead><tr><th>Category</th><th>Change in a year</th></tr></thead><tbody id=\"cpi\"></tbody></table>\n      <p class=\"note-line\" id=\"cpi-src\"></p>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Your prices</span><span data-today></span></div>\n      <div class=\"sub\">Your own inflation rate</div>\n      <div class=\"big-date\" id=\"rate\">&ndash;</div>\n      <div class=\"sub\" id=\"vs\"></div>\n      <div class=\"row\"><span>A year ago, per year</span><span class=\"num\" id=\"old\"></span></div>\n      <div class=\"row\"><span>Now, per year</span><span class=\"num\" id=\"new\"></span></div>\n      <div class=\"row total\"><span>Extra you pay a year</span><span class=\"num short\" id=\"extra\"></span></div>\n      <div class=\"note-line\" id=\"top\"></div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my summary (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV</button>\n      </div>\n      <p class=\"not-advice\">For education, not financial advice. Your rate covers only the items you list.</p>\n    </div>\n  </aside>\n</div>\n";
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

// Personal inflation: your own price changes, weighted by how often you buy. Runs in the browser only.
(function (root) {
  function calc(items) {
    var oldY = 0, newY = 0, rows = [];
    (items || []).forEach(function (it) {
      var n = Math.max(0, +it.perYear || 0), o = Math.max(0, +it.oldPrice || 0), w = Math.max(0, +it.newPrice || 0);
      if (!(o > 0) || !(n > 0)) return;
      oldY += o * n; newY += w * n;
      rows.push({ name: it.name, change: (w / o - 1) * 100, extra: (w - o) * n });
    });
    rows.sort(function (a, b) { return b.extra - a.extra; });
    return { oldYearly: Math.round(oldY * 100) / 100, newYearly: Math.round(newY * 100) / 100, rate: oldY > 0 ? (newY / oldY - 1) * 100 : 0, extraPerYear: Math.round((newY - oldY) * 100) / 100, rows: rows };
  }
  root.PT = root.PT || {};
  root.PT.inflation = { calc: calc };
})(typeof window !== "undefined" ? window : globalThis);

// Generated by data/fetch_cpi.py. Do not edit by hand.
(function (root) { root.PT = root.PT || {}; root.PT.CPI = {
"month": "September 2026",
"vs": "September 2025",
"source": "U.S. Bureau of Labor Statistics, CPI-U, not seasonally adjusted (api.bls.gov)",
"rows": [
{
"id": "CUUR0000SA0",
"label": "All items (official CPI)",
"change": 3.7
},
{
"id": "CUUR0000SAF11",
"label": "Groceries (food at home)",
"change": 1.8
},
{
"id": "CUUR0000SEFV",
"label": "Eating out",
"change": 3.5
},
{
"id": "CUUR0000SEHA",
"label": "Rent",
"change": 2.8
},
{
"id": "CUUR0000SEHF01",
"label": "Electricity",
"change": 4.4
},
{
"id": "CUUR0000SEHF02",
"label": "Gas utility (piped)",
"change": 5.0
},
{
"id": "CUUR0000SEHG",
"label": "Water, sewer and trash",
"change": 4.8
},
{
"id": "CUUR0000SETB01",
"label": "Gasoline",
"change": 34.2
},
{
"id": "CUUR0000SETE",
"label": "Car insurance",
"change": -5.0
},
{
"id": "CUUR0000SETA01",
"label": "New cars and trucks",
"change": 0.6
},
{
"id": "CUUR0000SETA02",
"label": "Used cars and trucks",
"change": -1.5
},
{
"id": "CUUR0000SETG",
"label": "Public transportation",
"change": 15.6
},
{
"id": "CUUR0000SAM",
"label": "Medical care",
"change": 1.5
},
{
"id": "CUUR0000SEEB03",
"label": "Child care and preschool",
"change": 3.1
},
{
"id": "CUUR0000SAA",
"label": "Clothing",
"change": 3.4
},
{
"id": "CUUR0000SAH3",
"label": "Household furnishings and supplies",
"change": 1.6
},
{
"id": "CUUR0000SAG1",
"label": "Personal care",
"change": 3.7
},
{
"id": "CUUR0000SAR",
"label": "Recreation",
"change": 2.8
},
{
"id": "CUUR0000SAE",
"label": "Education and communication",
"change": 2.3
}
]
}; })(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); }, last = null;
  var OFTEN = [["52", "Weekly"], ["26", "Every 2 weeks"], ["12", "Monthly"], ["4", "Every 3 months"], ["1", "Yearly"]];
  var items = [
    { name: "Groceries", oldPrice: 135, newPrice: 142, perYear: "52" },
    { name: "Rent", oldPrice: 1250, newPrice: 1295, perYear: "12" },
    { name: "Electric bill", oldPrice: 118, newPrice: 126, perYear: "12" },
    { name: "Gas for the car", oldPrice: 38, newPrice: 49, perYear: "52" },
    { name: "Car insurance", oldPrice: 920, newPrice: 905, perYear: "1" }
  ];
  PT.rows($("items"), items, [{ k: "name", label: "What", type: "text" }, { k: "oldPrice", label: "A year ago $", type: "num" }, { k: "newPrice", label: "Now $", type: "num" },
    { k: "perYear", label: "How often", type: "select", options: OFTEN }],
    { cls: "c5", addLabel: "+ Add something you buy", onChange: calc, blank: function () { return { name: "New item", oldPrice: 0, newPrice: 0, perYear: "12" }; } });
  var CPI = PT.CPI, all = CPI.rows[0];
  $("cpi-when").textContent = CPI.month + " compared with " + CPI.vs + ".";
  $("cpi").innerHTML = CPI.rows.map(function (r) { return "<tr><td>" + r.label + '</td><td class="num">' + (r.change > 0 ? "+" : "") + r.change.toFixed(1) + "%</td></tr>"; }).join("");
  $("cpi-src").textContent = "Source: " + CPI.source + ".";
  function calc() {
    var c = PT.inflation.calc(items); last = c;
    $("rate").textContent = (c.rate > 0 ? "+" : "") + c.rate.toFixed(1) + "%";
    $("rate").className = "big-date" + (c.rate > all.change ? " short" : "");
    $("vs").textContent = "Official CPI: " + (all.change > 0 ? "+" : "") + all.change.toFixed(1) + "% (" + CPI.month + ")";
    $("old").textContent = PT.money(c.oldYearly);
    $("new").textContent = PT.money(c.newYearly);
    $("extra").textContent = (c.extraPerYear < 0 ? "-" : "") + PT.money(Math.abs(c.extraPerYear));
    var up = c.rows.filter(function (r) { return r.extra > 0; }).slice(0, 3);
    $("top").innerHTML = up.length ? "Biggest increases: " + up.map(function (r) { return PT.esc(r.name) + " (+" + PT.money(r.extra) + " a year)"; }).join(", ") + "." : "";
  }
  $("csv").onclick = function () {
    if (!last) return;
    var rows = [["item", "price_a_year_ago", "price_now", "times_per_year", "change_percent", "extra_per_year"]];
    items.forEach(function (it) { var o = +it.oldPrice || 0, n = +it.newPrice || 0, k = +it.perYear || 0; rows.push([it.name, o.toFixed(2), n.toFixed(2), k, o ? ((n / o - 1) * 100).toFixed(1) : "", ((n - o) * k).toFixed(2)]); });
    rows.push(["Your rate", "", "", "", last.rate.toFixed(1), last.extraPerYear.toFixed(2)]);
    rows.push(["Official CPI " + CPI.month, "", "", "", all.change.toFixed(1), ""]);
    PT.csv("my-prices.csv", rows);
  };
  calc();
})();
