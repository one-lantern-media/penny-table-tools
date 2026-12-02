/* The Penny Table: Rent affordability calculator. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="rent-affordability"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>Your pay and costs</h2>\n      <p class=\"hint\">Monthly amounts. Example numbers are filled in.</p>\n      <div class=\"fields2\">\n        <div class=\"fld\"><label for=\"gross\">Pay before tax, per month</label><div class=\"money\"><span>$</span><input id=\"gross\" inputmode=\"decimal\" value=\"4200\"></div></div>\n        <div class=\"fld\"><label for=\"net\">Take-home pay, per month</label><div class=\"money\"><span>$</span><input id=\"net\" inputmode=\"decimal\" value=\"3350\"></div></div>\n      </div>\n      <div class=\"fld\"><label for=\"other\">Other needs per month (utilities, food, transportation, insurance, minimum debt payments)</label><div class=\"money\" style=\"max-width:260px\"><span>$</span><input id=\"other\" inputmode=\"decimal\" value=\"780\"></div></div>\n      <h2 style=\"margin-top:26px;font-size:22px\">Apartments you&rsquo;re looking at</h2>\n      <div class=\"grid-rows\" id=\"apts\"></div>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Rent check</span><span data-today></span></div>\n      <div class=\"sub\">Rent that passes all three</div>\n      <div class=\"big-date\" id=\"low\">&ndash;</div>\n      <div class=\"sub\">a month or less</div>\n      <div class=\"row\"><span>30% of pay before tax</span><span class=\"num\" id=\"rule-30\"></span></div>\n      <div class=\"row\"><span>40x rule (landlords)</span><span class=\"num\" id=\"rule-40x\"></span></div>\n      <div class=\"row\"><span>Your budget number</span><span class=\"num\" id=\"rb\"></span></div>\n      <div class=\"row\"><span>3x rule (some landlords)<br><small>monthly pay before tax &divide; 3</small></span><span class=\"num\" id=\"rule-3x\"></span></div>\n      <div class=\"row\"><span>2.5x rule (some landlords)<br><small>monthly pay before tax &divide; 2.5</small></span><span class=\"num\" id=\"rule-25x\"></span></div>\n      <p class=\"seg-note\">The amount at the top passes the 30% rule, the 40x rule and your budget number. The 3x and 2.5x rules are other income tests landlords may use instead of 40x.</p>\n      <div id=\"apt-out\"></div>\n      <div id=\"help\"></div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my comparison (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV</button>\n      </div>\n      <p class=\"not-advice\">For education, not financial advice. Landlords set their own income rules.</p>\n    </div>\n  </aside>\n</div>\n";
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

// Rent affordability: three common yardsticks. Runs in the browser only.
// 30% of gross pay (HUD's cost-burden line); the 40x rule many landlords use (yearly gross >= 40 x rent);
// and a budget number: half of take-home for needs, minus your other needs.
(function (root) {
  function calc(o) {
    var gross = Math.max(0, +o.grossMonthly || 0), net = Math.max(0, +o.netMonthly || 0), other = Math.max(0, +o.otherNeeds || 0);
    var r = {
      rule30: Math.round(gross * 0.30 * 100) / 100,
      rule40x: Math.round(gross * 12 / 40 * 100) / 100,
      // Landlord income multiples (monthly pay before tax at least 2.5x or 3x the rent). Shown for reference; the headline still uses 30%, 40x and the budget.
      rule3x: Math.round(gross / 3 * 100) / 100,
      rule25x: Math.round(gross / 2.5 * 100) / 100,
      budget: Math.round(Math.max(0, net * 0.5 - other) * 100) / 100
    };
    r.low = Math.min(r.rule30, r.rule40x, net > 0 ? r.budget : Infinity);
    if (o.rent > 0) {
      r.share = gross > 0 ? o.rent / gross * 100 : null;
      r.burden = r.share === null ? null : r.share > 50 ? "severe" : r.share > 30 ? "burdened" : "ok";
      r.incomeFor40x = o.rent * 40;
      r.incomeFor3x = o.rent * 3; r.incomeFor25x = o.rent * 2.5;
    }
    return r;
  }
  root.PT = root.PT || {};
  root.PT.rent = { calc: calc };
})(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); }, last = null;
  var apts = [{ name: "Maple St 1-bed", rent: 1150, util: 90 }, { name: "Downtown studio", rent: 1325, util: 0 }];
  PT.rows($("apts"), apts, [{ k: "name", label: "Apartment", type: "text" }, { k: "rent", label: "Rent $", type: "num" }, { k: "util", label: "Utilities on top $", type: "num" }],
    { cls: "c4", addLabel: "+ Add an apartment", onChange: calc, blank: function () { return { name: "Apartment " + (apts.length + 1), rent: 0, util: 0 }; } });
  document.querySelector(".inputs").addEventListener("input", function (e) { if (!e.target.closest(".line")) calc(); });
  var LABEL = { ok: "under 30%", burdened: "over 30%", severe: "over 50%" };
  function calc() {
    var g = PT.num($("gross").value), n = PT.num($("net").value), o = PT.num($("other").value);
    var r = PT.rent.calc({ grossMonthly: g, netMonthly: n, otherNeeds: o });
    $("low").textContent = PT.money(r.low === Infinity ? 0 : r.low);
    $("rule-30").textContent = PT.money(r.rule30); $("rule-40x").textContent = PT.money(r.rule40x); $("rb").textContent = n > 0 ? PT.money(r.budget) : "–";
    $("rule-3x").textContent = PT.money(r.rule3x); $("rule-25x").textContent = PT.money(r.rule25x);
    var rows = apts.map(function (a) {
      var total = (+a.rent || 0) + (+a.util || 0), c = PT.rent.calc({ grossMonthly: g, netMonthly: n, otherNeeds: o, rent: total });
      return { a: a, total: total, c: c, fits: total <= r.low + 0.005, landlord: g * 12 >= (+a.rent || 0) * 40 };
    });
    last = { r: r, rows: rows };
    $("help").innerHTML = rows.some(function (x) { return x.total > 0 && x.c.burden === "severe"; }) ? PT.help("rent") : "";
    $("apt-out").innerHTML = rows.length ? '<div class="row total"><span>Apartments</span><span></span></div>' + rows.map(function (x) {
      if (!(x.total > 0)) return "";
      return '<div class="row"><span>' + PT.esc(x.a.name) + "<br><small>" + PT.money(x.total) + " a month, " + (x.c.share === null ? "" : x.c.share.toFixed(0) + "% of pay before tax" + (x.c.burden === "ok" ? "" : " (" + LABEL[x.c.burden] + ")")) +
        (x.landlord ? "" : "; below the 40x income line") + (g >= (+x.a.rent || 0) * 3 ? "" : g >= (+x.a.rent || 0) * 2.5 ? "; passes 2.5x but not 3x" : "; below the 2.5x and 3x lines") + '</small></span><span class="num ' + (x.fits ? "good" : "short") + '">' + (x.fits ? "fits" : "over") + "</span></div>";
    }).join("") : "";
  }
  $("csv").onclick = function () {
    if (!last) return;
    var out = [["apartment", "rent", "utilities_on_top", "monthly_total", "percent_of_gross_pay", "income_landlord_wants_40x", "fits_all_three"]];
    last.rows.forEach(function (x) { out.push([x.a.name, (+x.a.rent || 0).toFixed(2), (+x.a.util || 0).toFixed(2), x.total.toFixed(2), x.c.share === null ? "" : x.c.share.toFixed(1), ((+x.a.rent || 0) * 40).toFixed(0), x.fits ? "yes" : "no"]); });
    out.push(["30% rule", "", "", last.r.rule30.toFixed(2), "", "", ""]); out.push(["40x rule", "", "", last.r.rule40x.toFixed(2), "", "", ""]); out.push(["Budget number", "", "", last.r.budget.toFixed(2), "", "", ""]);
    out.push(["3x rule", "", "", last.r.rule3x.toFixed(2), "", "", ""]); out.push(["2.5x rule", "", "", last.r.rule25x.toFixed(2), "", "", ""]);
    PT.csv("apartments.csv", out);
  };
  calc();
})();
