/* The Penny Table: CPI inflation calculator. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="cpi-inflation-calculator"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>Dollars across the years</h2>\n      <p class=\"hint\">Example numbers are filled in. Pick any two years from 1913 on.</p>\n      <div class=\"fields2\">\n        <div class=\"fld\"><label for=\"amount\">Amount</label><div class=\"money\"><span>$</span><input id=\"amount\" inputmode=\"decimal\" value=\"100\"></div></div>\n        <div class=\"fld\"><label for=\"from\">In this year</label><select id=\"from\"></select></div>\n        <div class=\"fld\"><label for=\"to\">Is worth, in this year</label><select id=\"to\"></select></div>\n      </div>\n      <p class=\"seg-note\">Uses the official CPI-U yearly averages from the U.S. Bureau of Labor Statistics. For a month-by-month answer, the <a href=\"https://www.bls.gov/data/inflation_calculator.htm\">BLS CPI inflation calculator</a> works by month.</p>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Buying power</span><span id=\"years-tag\"></span></div>\n      <div class=\"sub\" id=\"head-sub\"></div>\n      <div class=\"big-date\" id=\"head\">&ndash;</div>\n      <div class=\"sub\" id=\"head-2\"></div>\n      <div class=\"row\"><span id=\"chg-l\">Prices changed by</span><span class=\"num\" id=\"r-chg\"></span></div>\n      <div class=\"row\"><span>Average change a year</span><span class=\"num\" id=\"r-avg\"></span></div>\n      <div class=\"row\"><span id=\"cpi-a-l\">CPI-U, first year</span><span class=\"num\" id=\"r-a\"></span></div>\n      <div class=\"row\"><span id=\"cpi-b-l\">CPI-U, second year</span><span class=\"num\" id=\"r-b\"></span></div>\n      <div class=\"note-line\">CPI-U is the average for city households across the U.S. Your own costs may have risen faster or slower. To check yours, try the <a href=\"/page/tools/personal-inflation\">personal inflation calculator</a>.</div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my result (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV, year by year</button>\n      </div>\n      <p class=\"not-advice\" id=\"src\"></p>\n    </div>\n  </aside>\n</div>\n";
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

// Generated by data/fetch_cpi_history.py. Do not edit by hand.
(function (root) { root.PT = root.PT || {}; root.PT.CPIH = {"source":"U.S. Bureau of Labor Statistics, CPI-U, U.S. city average, all items, annual average (series CUUR0000SA0)","first":1913,"last":2025,"fetched":"2026-12-02","avg":{"1913":9.9,"1914":10.0,"1915":10.1,"1916":10.9,"1917":12.8,"1918":15.1,"1919":17.3,"1920":20.0,"1921":17.9,"1922":16.8,"1923":17.1,"1924":17.1,"1925":17.5,"1926":17.7,"1927":17.4,"1928":17.1,"1929":17.1,"1930":16.7,"1931":15.2,"1932":13.7,"1933":13.0,"1934":13.4,"1935":13.7,"1936":13.9,"1937":14.4,"1938":14.1,"1939":13.9,"1940":14.0,"1941":14.7,"1942":16.3,"1943":17.3,"1944":17.6,"1945":18.0,"1946":19.5,"1947":22.3,"1948":24.1,"1949":23.8,"1950":24.1,"1951":26.0,"1952":26.5,"1953":26.7,"1954":26.9,"1955":26.8,"1956":27.2,"1957":28.1,"1958":28.9,"1959":29.1,"1960":29.6,"1961":29.9,"1962":30.2,"1963":30.6,"1964":31.0,"1965":31.5,"1966":32.4,"1967":33.4,"1968":34.8,"1969":36.7,"1970":38.8,"1971":40.5,"1972":41.8,"1973":44.4,"1974":49.3,"1975":53.8,"1976":56.9,"1977":60.6,"1978":65.2,"1979":72.6,"1980":82.4,"1981":90.9,"1982":96.5,"1983":99.6,"1984":103.9,"1985":107.6,"1986":109.6,"1987":113.6,"1988":118.3,"1989":124.0,"1990":130.7,"1991":136.2,"1992":140.3,"1993":144.5,"1994":148.2,"1995":152.4,"1996":156.9,"1997":160.5,"1998":163.0,"1999":166.6,"2000":172.2,"2001":177.1,"2002":179.9,"2003":184.0,"2004":188.9,"2005":195.3,"2006":201.6,"2007":207.342,"2008":215.303,"2009":214.537,"2010":218.056,"2011":224.939,"2012":229.594,"2013":232.957,"2014":236.736,"2015":237.017,"2016":240.007,"2017":245.12,"2018":251.107,"2019":255.657,"2020":258.811,"2021":270.97,"2022":292.655,"2023":304.702,"2024":313.689,"2025":321.943}}; })(typeof window !== "undefined" ? window : globalThis);

// CPI inflation calculator: what an amount in one year is worth in another, using CPI-U annual averages (PT.CPIH).
// Runs in the browser only. Uses yearly averages, so it can differ a little from a month-to-month figure.
(function (root) {
  function calc(o) {
    var H = root.PT.CPIH.avg, a = H[String(o.from)], b = H[String(o.to)], amount = Math.max(0, +o.amount || 0);
    if (!a || !b) return null;
    var value = amount * b / a, change = (b / a - 1) * 100, years = Math.abs(+o.to - +o.from);
    var early = +o.to >= +o.from ? a : b, late = +o.to >= +o.from ? b : a;  // average yearly change in prices, earlier year to later year
    var avgYearly = years > 0 ? (Math.pow(late / early, 1 / years) - 1) * 100 : 0;
    var r = function (v, d) { var f = Math.pow(10, d); return Math.round(v * f) / f; };
    return { value: r(value, 2), change: r(change, 1), avgYearly: r(avgYearly, 2), from: a, to: b, years: years };
  }
  root.PT = root.PT || {};
  root.PT.cpicalc = { calc: calc };
})(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); }, H = PT.CPIH, last = null;
  var opts = ""; for (var y = H.last; y >= H.first; y--) opts += '<option value="' + y + '">' + y + "</option>";
  $("from").innerHTML = opts; $("to").innerHTML = opts;
  $("from").value = "2000"; $("to").value = String(H.last);
  $("src").textContent = "For education, not financial advice. Data: U.S. Bureau of Labor Statistics, CPI-U yearly averages, " + H.first + " to " + H.last + ".";
  document.querySelector(".inputs").addEventListener("input", calc);
  document.querySelector(".inputs").addEventListener("change", calc);
  function calc() {
    var amount = PT.num($("amount").value), from = +$("from").value, to = +$("to").value;
    var r = PT.cpicalc.calc({ amount: amount, from: from, to: to });
    if (!r) return;
    last = { r: r, amount: amount, from: from, to: to };
    var money = function (v) { return PT.money(v, true); };
    $("years-tag").textContent = from + " to " + to;
    $("head-sub").textContent = money(amount) + " in " + from + " is worth about";
    $("head").textContent = money(r.value);
    $("head-2").textContent = from === to ? "Same year, same buying power." : "in " + to + " dollars, the same buying power";
    $("chg-l").textContent = "Prices changed, " + Math.min(from, to) + " to " + Math.max(from, to);
    var big = to >= from ? r.change : (H.avg[String(from)] / H.avg[String(to)] - 1) * 100;
    $("r-chg").textContent = (big >= 0 ? "+" : "") + big.toFixed(1) + "%";
    $("r-avg").textContent = r.years ? (r.avgYearly >= 0 ? "+" : "") + r.avgYearly.toFixed(2) + "%" : "–";
    $("cpi-a-l").textContent = "CPI-U, " + from + " average"; $("cpi-b-l").textContent = "CPI-U, " + to + " average";
    $("r-a").textContent = r.from.toFixed(3).replace(/0+$/, "").replace(/\.$/, ""); $("r-b").textContent = r.to.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
  }
  $("csv").onclick = function () {
    if (!last) return;
    var a = Math.min(last.from, last.to), b = Math.max(last.from, last.to), base = H.avg[String(last.from)];
    var out = [["year", "cpi_u_yearly_average", "value_of_" + last.amount.toFixed(2) + "_from_" + last.from]];
    for (var y = a; y <= b; y++) out.push([y, H.avg[String(y)], (last.amount * H.avg[String(y)] / base).toFixed(2)]);
    out.push([]); out.push(["source", H.source]);
    PT.csv("cpi-inflation-" + last.from + "-" + last.to + ".csv", out);
  };
  calc();
})();
