/* The Penny Table: How long will my money last. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="how-long-will-my-money-last"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>Your money, month by month</h2>\n      <p class=\"hint\">Example numbers are filled in. Use monthly amounts.</p>\n      <div class=\"fields2\">\n        <div class=\"fld\"><label for=\"cash\">Money you have now (checking, savings, cash)</label><div class=\"money\"><span>$</span><input id=\"cash\" inputmode=\"decimal\" value=\"3000\"></div></div>\n        <div class=\"fld\"><label for=\"income\">Money coming in each month (pay, benefits, support)</label><div class=\"money\"><span>$</span><input id=\"income\" inputmode=\"decimal\" value=\"1200\"></div></div>\n        <div class=\"fld\"><label for=\"spend\">Spending each month (rent, bills, food, everything)</label><div class=\"money\"><span>$</span><input id=\"spend\" inputmode=\"decimal\" value=\"2000\"></div></div>\n      </div>\n      <div class=\"fld\" style=\"margin-top:20px\">\n        <label for=\"cut\">What if I cut <b id=\"cut-v\">$0</b> a month?</label>\n        <input type=\"range\" id=\"cut\" min=\"0\" max=\"2000\" step=\"25\" value=\"0\" style=\"width:100%\">\n      </div>\n      <p class=\"seg-note\">Count money you&rsquo;re sure of. If income changes from month to month, use a low month.</p>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Money check</span><span data-today></span></div>\n      <div class=\"sub\" id=\"head-sub\">Your money lasts about</div>\n      <div class=\"big-date\" id=\"head\">&ndash;</div>\n      <div class=\"sub\" id=\"head-2\"></div>\n      <div class=\"row\"><span>Money you have now</span><span class=\"num\" id=\"r-cash\"></span></div>\n      <div class=\"row\"><span>Coming in each month</span><span class=\"num\" id=\"r-in\"></span></div>\n      <div class=\"row\"><span>Going out each month</span><span class=\"num\" id=\"r-out\"></span></div>\n      <div class=\"row total\"><span id=\"r-gap-l\">Short each month</span><span class=\"num\" id=\"r-gap\"></span></div>\n      <div id=\"sched-out\"></div>\n      <div id=\"help\"></div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my plan (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV</button>\n      </div>\n      <p class=\"not-advice\">For education, not financial advice. This is a simple count with no interest or investment growth.</p>\n    </div>\n  </aside>\n</div>\n";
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

// How long will my money last. Runs in the browser only. No interest or investment returns, on purpose.
(function (root) {
  // cash: money on hand now; income: money coming in each month; spend: spending each month; cut: what you'd trim each month.
  function calc(o) {
    var cash = Math.max(0, +o.cash || 0), income = Math.max(0, +o.income || 0), spend = Math.max(0, (+o.spend || 0) - Math.max(0, +o.cut || 0));
    var burn = spend - income, r2 = function (v) { return Math.round(v * 100) / 100; };
    if (burn <= 0) return { lasts: true, burn: r2(burn), months: null, leftover: null, schedule: [] };
    var full = Math.floor(cash / burn + 1e-9), leftover = r2(cash - full * burn), schedule = [];
    for (var m = 1; m <= Math.min(full + 1, 120); m++) schedule.push({ month: m, start: r2(cash - (m - 1) * burn), end: r2(cash - m * burn) });
    return { lasts: false, burn: r2(burn), months: full, exact: r2(cash / burn), leftover: leftover, shortMonth: full + 1, shortBy: r2(burn - leftover), schedule: schedule };
  }
  root.PT = root.PT || {};
  root.PT.lasting = { calc: calc };
})(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); }, last = null;
  document.querySelector(".inputs").addEventListener("input", calc);
  function months(n) { return n === 1 ? "1 month" : n + " months"; }
  function calc() {
    var cash = PT.num($("cash").value), income = PT.num($("income").value), spend = PT.num($("spend").value);
    var cutEl = $("cut"); cutEl.max = Math.max(100, Math.ceil(spend / 25) * 25); var cut = Math.min(+cutEl.value || 0, spend);
    $("cut-v").textContent = PT.money(cut);
    var r = PT.lasting.calc({ cash: cash, income: income, spend: spend, cut: cut }), base = cut ? PT.lasting.calc({ cash: cash, income: income, spend: spend }) : r;
    last = { r: r, cash: cash, income: income, spend: spend, cut: cut };
    $("r-cash").textContent = PT.money(cash); $("r-in").textContent = PT.money(income); $("r-out").textContent = PT.money(spend - cut);
    if (r.lasts) {
      $("head-sub").textContent = "Coming in vs going out";
      $("head").textContent = "Covered";
      $("head-2").textContent = "Your income covers your spending, so your money doesn't run down.";
      $("r-gap-l").textContent = "Left over each month"; $("r-gap").textContent = PT.money(-r.burn); $("r-gap").className = "num good";
      $("sched-out").innerHTML = ""; $("help").innerHTML = ""; return;
    }
    $("head-sub").textContent = "Your money lasts about";
    $("head").textContent = r.months === 0 ? "Less than a month" : months(r.months);
    var short = "Month " + r.shortMonth + " (" + PT.monthName(r.shortMonth - 1) + ") comes up " + PT.money(r.shortBy) + " short.";
    $("head-2").textContent = r.leftover > 0 ? "After that, " + PT.money(r.leftover) + " is left. " + short : short;
    $("r-gap-l").textContent = "Short each month"; $("r-gap").textContent = PT.money(r.burn); $("r-gap").className = "num short";
    var cutLine = cut && !base.lasts ? '<p class="seg-note">Cutting ' + PT.money(cut) + " a month changes it from " + months(base.months) + " to " + months(r.months) + ".</p>" : "";
    var rows = r.schedule.slice(0, 24).map(function (s) {
      return "<tr><td>" + s.month + ": " + PT.monthName(s.month - 1) + "</td><td>" + PT.money(s.start) + "</td><td" + (s.end < 0 ? ' class="hot"' : "") + ">" + (s.end < 0 ? "short " + PT.money(-s.end) : PT.money(s.end)) + "</td></tr>";
    }).join("");
    $("sched-out").innerHTML = cutLine + '<div class="sched-wrap"><table class="sched"><thead><tr><th>Month</th><th>Start</th><th>End</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      (r.schedule.length > 24 ? '<p class="seg-note">The table shows the first 24 months.</p>' : "") + '<p class="seg-note">Month 1 starts today.</p>';
    $("help").innerHTML = r.exact < 2 ? PT.help("cash") : "";
  }
  $("csv").onclick = function () {
    if (!last) return;
    var r = last.r, out = [["month", "month_name", "start", "end"]];
    if (r.lasts) out.push(["", "", "", "income covers spending"]);
    else r.schedule.forEach(function (s) { out.push([s.month, PT.monthName(s.month - 1), s.start.toFixed(2), s.end.toFixed(2)]); });
    out.push([]); out.push(["money_now", last.cash.toFixed(2)]); out.push(["income_monthly", last.income.toFixed(2)]); out.push(["spending_monthly", (last.spend - last.cut).toFixed(2)]);
    if (last.cut) out.push(["cut_monthly", last.cut.toFixed(2)]);
    PT.csv("how-long-my-money-lasts.csv", out);
  };
  calc();
})();
