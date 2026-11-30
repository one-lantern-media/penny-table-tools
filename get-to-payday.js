/* The Penny Table: Get-to-payday planner. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="get-to-payday"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>Until your next paycheck</h2>\n      <p class=\"hint\">Example numbers are filled in. Replace them with yours.</p>\n      <div class=\"fields2\">\n        <div class=\"fld\"><label for=\"cash\">Cash you have now</label><div class=\"money\"><span>$</span><input id=\"cash\" inputmode=\"decimal\" value=\"640\"></div></div>\n        <div class=\"fld\"><label for=\"payday\">Next payday</label><input type=\"date\" id=\"payday\"></div>\n      </div>\n      <div class=\"fld\"><label for=\"daily\">Everyday spending per day (food, gas, small things)</label><div class=\"money\"><span>$</span><input id=\"daily\" inputmode=\"decimal\" value=\"25\"></div></div>\n      <h2 style=\"margin-top:26px;font-size:22px\">Bills due before payday</h2>\n      <div class=\"grid-rows\" id=\"bills\"></div>\n    </div>\n    <div class=\"panel\" style=\"margin-top:22px\">\n      <h2 style=\"font-size:22px\">Day by day</h2>\n      <table class=\"cal\"><thead><tr><th>Day</th><th>Bills</th><th>Out</th><th>Balance</th></tr></thead><tbody id=\"cal\"></tbody></table>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>To payday</span><span data-today></span></div>\n      <div class=\"sub\" id=\"head-sub\">At this rate</div>\n      <div class=\"big-date\" id=\"head\">&ndash;</div>\n      <div class=\"sub\" id=\"head-2\"></div>\n      <div class=\"row\"><span>Cash now</span><span class=\"num\" id=\"r-cash\"></span></div>\n      <div class=\"row\"><span>Bills before payday</span><span class=\"num\" id=\"r-bills\"></span></div>\n      <div class=\"row\"><span>Everyday spending</span><span class=\"num\" id=\"r-spend\"></span></div>\n      <div class=\"row total\"><span id=\"r-end-label\">Left on payday</span><span class=\"num\" id=\"r-end\"></span></div>\n      <div class=\"row\"><span>Per day after bills</span><span class=\"num\" id=\"r-day\"></span></div>\n      <div id=\"moves\"></div>\n      <div id=\"help\"></div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my plan (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV</button>\n      </div>\n      <p class=\"not-advice\">For education, not financial advice. It assumes the same spending every day.</p>\n    </div>\n  </aside>\n</div>\n";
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

// Get-to-payday: day-by-day balance from today until the next paycheck. Runs in the browser only.
// Day 0 is today. Payday is day `days`; money that arrives on payday isn't counted.
// Each day: bills due that day come out, then the day's spending.
(function (root) {
  function plan(o) {
    var cash = +o.cash || 0, days = Math.max(1, Math.round(+o.days || 0)), daily = Math.max(0, +o.daily || 0);
    var bills = (o.bills || []).map(function (b) { return { name: b.name, amount: Math.max(0, +b.amount || 0), due: Math.round(+b.due || 0) }; });
    var before = bills.filter(function (b) { return b.due < days; }), after = bills.filter(function (b) { return b.due >= days; });
    var bal = cash, timeline = [], firstShortDay = null;
    for (var d = 0; d < days; d++) {
      var due = before.filter(function (b) { return Math.max(0, b.due) === d; });
      var paid = due.reduce(function (s, b) { return s + b.amount; }, 0);
      bal = bal - paid - daily;
      timeline.push({ day: d, bills: due.map(function (b) { return b.name; }), billTotal: paid, spend: daily, balance: Math.round(bal * 100) / 100 });
      if (firstShortDay === null && bal < -0.005) firstShortDay = d;
    }
    var billsTotal = before.reduce(function (s, b) { return s + b.amount; }, 0);
    return {
      days: days, billsTotal: billsTotal, spendTotal: daily * days,
      endBalance: Math.round(bal * 100) / 100,
      perDay: Math.round((cash - billsTotal) / days * 100) / 100,
      firstShortDay: firstShortDay, short: firstShortDay !== null,
      shortBy: bal < 0 ? Math.round(-bal * 100) / 100 : 0,
      before: before, after: after, timeline: timeline
    };
  }
  root.PT = root.PT || {};
  root.PT.payday = { plan: plan };
})(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); }, last = null;
  $("payday").value = PT.isoIn(9);
  var bills = [{ name: "Electric", amount: 140, date: PT.isoIn(2) }, { name: "Phone", amount: 65, date: PT.isoIn(5) }, { name: "Car payment", amount: 285, date: PT.isoIn(7) }];
  PT.rows($("bills"), bills, [{ k: "name", label: "Bill", type: "text" }, { k: "amount", label: "Amount $", type: "num" }, { k: "date", label: "Due", type: "date" }],
    { cls: "c4", addLabel: "+ Add a bill", onChange: calc, blank: function () { return { name: "New bill", amount: 0, date: PT.isoIn(1) }; } });
  document.querySelector(".inputs").addEventListener("input", function (e) { if (!e.target.closest(".line")) calc(); });
  function dateOf(d) { return PT.dateIn(d).replace(/, \d{4}$/, ""); }
  function calc() {
    var days = Math.max(1, PT.daysUntil($("payday").value) || 1);
    var p = PT.payday.plan({ cash: PT.num($("cash").value), days: days, daily: PT.num($("daily").value),
      bills: bills.map(function (b) { return { name: b.name, amount: b.amount, due: Math.max(0, PT.daysUntil(b.date) || 0) }; }) });
    last = p;
    $("head-sub").textContent = p.short ? "Money runs short on" : "You make it to payday";
    $("head").textContent = p.short ? dateOf(p.firstShortDay) : "with " + PT.money(p.endBalance) + " left";
    $("head").className = "big-date" + (p.short ? " short" : "");
    $("head-2").textContent = days + (days === 1 ? " day" : " days") + " until payday (" + dateOf(days) + ")";
    $("r-cash").textContent = PT.money(PT.num($("cash").value));
    $("r-bills").textContent = PT.money(p.billsTotal);
    $("r-spend").textContent = PT.money(p.spendTotal);
    $("r-end-label").textContent = p.endBalance >= 0 ? "Left on payday" : "Short by";
    $("r-end").textContent = PT.money(Math.abs(p.endBalance));
    $("r-end").className = "num " + (p.endBalance >= 0 ? "good" : "short");
    $("r-day").textContent = p.perDay > 0 ? PT.money(p.perDay, true) : "$0";
    var moves = "";
    if (p.short) {
      var big = p.before.slice().sort(function (a, b) { return b.amount - a.amount; }).slice(0, 3);
      moves = '<div class="warn">To close the ' + PT.money(p.shortBy) + " gap: spend " + PT.money(Math.ceil(p.shortBy / days)) + " less a day, or ask to move a bill past payday" +
        (big.length ? " (biggest: " + big.map(function (b) { return PT.esc(b.name) + " " + PT.money(b.amount); }).join(", ") + ")" : "") + ".</div>";
    }
    if (p.after.length) moves += '<div class="note-line">Due on or after payday, not counted: ' + p.after.map(function (b) { return PT.esc(b.name); }).join(", ") + ".</div>";
    $("moves").innerHTML = moves;
    $("help").innerHTML = p.short ? PT.help("cash") : "";
    $("cal").innerHTML = p.timeline.map(function (t) {
      return '<tr class="' + (t.balance < 0 ? "neg " : "") + (t.bills.length ? "billday" : "") + '"><td>' + dateOf(t.day) + "</td><td>" + (t.bills.length ? PT.esc(t.bills.join(", ")) : "&ndash;") +
        '</td><td>' + PT.money(t.billTotal + t.spend) + "</td><td>" + PT.money(t.balance) + "</td></tr>";
    }).join("");
  }
  $("csv").onclick = function () {
    if (!last) return;
    var rows = [["date", "bills_due", "bill_amount", "everyday_spending", "balance_end_of_day"]];
    last.timeline.forEach(function (t) { rows.push([PT.dateIn(t.day), t.bills.join("; "), t.billTotal.toFixed(2), t.spend.toFixed(2), t.balance.toFixed(2)]); });
    PT.csv("payday-calendar.csv", rows);
  };
  calc();
})();
