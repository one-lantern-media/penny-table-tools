/* The Penny Table: Debt payoff planner. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="debt-payoff-planner"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>What you owe</h2>\n      <p class=\"hint\">Example numbers are filled in. Replace them with yours.</p>\n      <table class=\"debts\">\n        <thead><tr><th>Name</th><th>Balance</th><th>APR %</th><th>Minimum / mo</th><th><span class=\"sr\">Remove</span></th></tr></thead>\n        <tbody id=\"rows\"></tbody>\n      </table>\n      <button class=\"add\" id=\"add\" type=\"button\">+ Add a debt</button>\n      <div class=\"field\">\n        <label for=\"budget\">What you can pay toward debt each month</label>\n        <div class=\"money\"><span>$</span><input id=\"budget\" inputmode=\"decimal\" value=\"550\" aria-describedby=\"budget-note\"></div>\n        <p class=\"seg-note\" id=\"budget-note\">Include all the minimums. Anything above them speeds things up.</p>\n      </div>\n      <div class=\"field\">\n        <span style=\"display:block;font-weight:700;margin-bottom:6px\" id=\"m-label\">Which debt gets the extra money first?</span>\n        <div class=\"seg\" role=\"group\" aria-labelledby=\"m-label\">\n          <button type=\"button\" data-m=\"avalanche\" aria-pressed=\"true\">Highest rate first</button>\n          <button type=\"button\" data-m=\"snowball\" aria-pressed=\"false\">Smallest balance first</button>\n        </div>\n        <p class=\"seg-note\">Highest rate first (&ldquo;avalanche&rdquo;) costs less. Smallest first (&ldquo;snowball&rdquo;) gives quicker wins. Both work if you stick with them.</p>\n      </div>\n    </div>\n    <div class=\"panel chart\" style=\"margin-top:22px\">\n      <h2>Total balance, month by month</h2>\n      <p class=\"hint\">Blue: your plan. Red dashed: paying only the minimums.</p>\n      <div id=\"chart\"></div>\n      <table class=\"sched\"><caption class=\"sr\">First 12 months of the plan</caption><thead><tr><th>Month</th><th>Paid</th><th>Interest</th><th>Still owed</th></tr></thead><tbody id=\"sched\"></tbody></table>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Your plan</span><span data-today></span></div>\n      <div class=\"sub\">Debt-free by</div>\n      <div class=\"big-date\" id=\"free-date\">&ndash;</div>\n      <div class=\"sub\" id=\"free-months\"></div>\n      <div id=\"lines\"></div>\n      <div class=\"row total\"><span>Interest you&rsquo;ll pay</span><span class=\"num\" id=\"interest\">&ndash;</span></div>\n      <div class=\"compare\">\n        <div id=\"c-av\"><span>Highest rate first</span><b class=\"num\" id=\"av\"></b></div>\n        <div id=\"c-sn\"><span>Smallest first</span><b class=\"num\" id=\"sn\"></b></div>\n      </div>\n      <div class=\"row\" style=\"margin-top:10px\"><span>Minimums only</span><span class=\"num short\" id=\"mins\"></span></div>\n      <div id=\"warn\"></div>\n      <div id=\"help\"></div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my plan (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV</button>\n      </div>\n      <p class=\"not-advice\">An estimate for education, not financial advice. Your lender&rsquo;s numbers may differ.</p>\n    </div>\n  </aside>\n</div>\n";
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

// Debt payoff math. Runs in the browser only; nothing is sent anywhere.
// Each month: interest = balance * APR / 12; pay every minimum; the rest of the
// monthly budget goes to the target debt (snowball = smallest balance,
// avalanche = highest APR). Freed-up minimums roll into the target.
(function (root) {
  function simulate(debts, budget, method, maxMonths) {
    maxMonths = maxMonths || 600;
    var d = debts.map(function (x) { return { name: x.name, bal: +x.balance || 0, apr: +x.apr || 0, min: +x.min || 0, paidOffMonth: null }; })
                 .filter(function (x) { return x.bal > 0; });
    var minSum = d.reduce(function (s, x) { return s + x.min; }, 0);
    if (budget < minSum) return { error: "short", minSum: minSum };
    var months = 0, totalInterest = 0, history = [], rows = [];
    history.push(d.reduce(function (s, x) { return s + x.bal; }, 0));
    while (d.some(function (x) { return x.bal > 0.005; }) && months < maxMonths) {
      months++;
      var interest = 0;
      d.forEach(function (x) { if (x.bal > 0) { var i = x.bal * x.apr / 100 / 12; x.bal += i; interest += i; } });
      totalInterest += interest;
      var left = budget, paid = 0;
      d.forEach(function (x) { if (x.bal > 0) { var p = Math.min(x.min, x.bal); x.bal -= p; left -= p; paid += p; } });
      var order = d.filter(function (x) { return x.bal > 0.005; });
      order.sort(method === "avalanche" ? function (a, b) { return b.apr - a.apr || a.bal - b.bal; }
                                        : function (a, b) { return a.bal - b.bal || b.apr - a.apr; });
      for (var k = 0; k < order.length && left > 0.005; k++) {
        var p2 = Math.min(left, order[k].bal); order[k].bal -= p2; left -= p2; paid += p2;
      }
      d.forEach(function (x) { if (x.bal <= 0.005 && x.paidOffMonth === null) { x.bal = 0; x.paidOffMonth = months; } });
      var remaining = d.reduce(function (s, x) { return s + x.bal; }, 0);
      history.push(remaining);
      rows.push({ month: months, paid: paid, interest: interest, remaining: remaining });
    }
    return { months: months, totalInterest: totalInterest, history: history, rows: rows,
             order: d.slice().sort(function (a, b) { return a.paidOffMonth - b.paidOffMonth; }),
             neverEnds: months >= maxMonths };
  }
  // Minimum payments only, no rollover: the comparison people rarely see.
  function minimumsOnly(debts, maxMonths) {
    var budget = debts.reduce(function (s, x) { return s + (+x.min || 0); }, 0);
    var total = 0, longest = 0;
    debts.forEach(function (x) {
      var r = simulate([x], +x.min, "snowball", maxMonths);
      total += r.totalInterest; longest = Math.max(longest, r.months);
    });
    return { totalInterest: total, months: longest, budget: budget };
  }
  root.PT = root.PT || {};
  root.PT.payoff = { simulate: simulate, minimumsOnly: minimumsOnly };
})(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var debts = [
    { name: "Store card", balance: 1450, apr: 29.99, min: 45 },
    { name: "Visa", balance: 3200, apr: 24.99, min: 95 },
    { name: "Car loan", balance: 6800, apr: 8.9, min: 210 },
    { name: "Medical bill", balance: 900, apr: 0, min: 50 }
  ];
  var method = "avalanche", last = null, rowsEl = document.getElementById("rows");
  var $ = function (id) { return document.getElementById(id); };
  function drawRows() {
    rowsEl.innerHTML = "";
    debts.forEach(function (d, i) {
      var n = PT.esc(d.name), tr = document.createElement("tr");
      tr.innerHTML =
        '<td data-label="Name"><input type="text" aria-label="Debt name" value="' + n + '" data-k="name" data-i="' + i + '"></td>' +
        '<td data-label="Balance $"><input inputmode="decimal" aria-label="Balance for ' + n + '" value="' + d.balance + '" data-k="balance" data-i="' + i + '"></td>' +
        '<td data-label="APR %"><input inputmode="decimal" aria-label="APR for ' + n + '" value="' + d.apr + '" data-k="apr" data-i="' + i + '"></td>' +
        '<td data-label="Minimum $"><input inputmode="decimal" aria-label="Minimum payment for ' + n + '" value="' + d.min + '" data-k="min" data-i="' + i + '"></td>' +
        '<td><button class="rm" type="button" aria-label="Remove ' + n + '" data-rm="' + i + '">&times;</button></td>';
      rowsEl.appendChild(tr);
    });
  }
  rowsEl.addEventListener("input", function (e) { var t = e.target, k = t.dataset.k; if (!k) return; debts[+t.dataset.i][k] = k === "name" ? t.value : PT.num(t.value); calc(); });
  rowsEl.addEventListener("click", function (e) { var i = e.target.dataset.rm; if (i === undefined) return; debts.splice(+i, 1); drawRows(); calc(); });
  $("add").onclick = function () { debts.push({ name: "Debt " + (debts.length + 1), balance: 0, apr: 0, min: 0 }); drawRows(); calc(); rowsEl.querySelector("tr:last-child input").focus(); };
  $("budget").addEventListener("input", calc);
  document.querySelectorAll(".seg button").forEach(function (b) {
    b.onclick = function () { method = b.dataset.m; document.querySelectorAll(".seg button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); calc(); };
  });
  function minsHistory(ds) {
    var h = [], b = ds.map(function (d) { return { bal: d.balance, apr: d.apr, min: d.min }; });
    h.push(b.reduce(function (s, x) { return s + x.bal; }, 0));
    for (var m = 0; m < 600 && b.some(function (x) { return x.bal > 0.005; }); m++) {
      b.forEach(function (x) { if (x.bal > 0) { x.bal += x.bal * x.apr / 1200; x.bal -= Math.min(x.min, x.bal); } });
      h.push(b.reduce(function (s, x) { return s + x.bal; }, 0));
    }
    return h;
  }
  function calc() {
    var budget = PT.num($("budget").value), live = debts.filter(function (d) { return d.balance > 0; });
    $("warn").innerHTML = ""; $("help").innerHTML = "";
    if (!live.length) { $("free-date").textContent = "Add a debt"; return; }
    var r = PT.payoff.simulate(debts, budget, method);
    if (r.error) {
      $("warn").innerHTML = '<div class="warn">Your minimums add up to ' + PT.money(r.minSum) + " a month, more than " + PT.money(budget) + ". Raise the monthly amount to at least the minimums, or call your lenders about a lower payment.</div>";
      $("help").innerHTML = PT.help("debt");
      return;
    }
    last = r;
    var stuck = live.some(function (d) { return d.min > 0 && d.min <= d.balance * d.apr / 1200; });
    $("free-date").textContent = r.neverEnds ? "Not at this amount" : PT.monthName(r.months);
    $("free-months").textContent = r.neverEnds ? "Interest grows faster than the payments." : PT.duration(r.months) + " from now";
    $("interest").textContent = PT.money(r.totalInterest);
    $("lines").innerHTML = r.order.map(function (d) { return '<div class="row"><span>' + PT.esc(d.name) + " " + d.apr + '%</span><span class="num">' + (d.paidOffMonth ? "month " + d.paidOffMonth : "&ndash;") + "</span></div>"; }).join("");
    var av = PT.payoff.simulate(debts, budget, "avalanche"), sn = PT.payoff.simulate(debts, budget, "snowball"), mo = PT.payoff.minimumsOnly(live);
    $("av").textContent = av.months + " mo · " + PT.money(av.totalInterest);
    $("sn").textContent = sn.months + " mo · " + PT.money(sn.totalInterest);
    $("c-av").className = method === "avalanche" ? "on" : ""; $("c-sn").className = method === "snowball" ? "on" : "";
    $("mins").textContent = (mo.months >= 600 || stuck) ? "never pays off" : mo.months + " mo · " + PT.money(mo.totalInterest);
    if (stuck || r.neverEnds || r.months > 60) $("help").innerHTML = PT.help("debt");
    if (stuck) $("warn").innerHTML = '<div class="warn">At least one minimum is smaller than that debt&rsquo;s monthly interest, so paying only that minimum never clears it.</div>';
    $("sched").innerHTML = r.rows.slice(0, 12).map(function (x) { return "<tr><td>" + PT.monthName(x.month) + '</td><td class="num">' + PT.money(x.paid) + '</td><td class="num">' + PT.money(x.interest) + '</td><td class="num">' + PT.money(x.remaining) + "</td></tr>"; }).join("");
    PT.lineChart($("chart"), [{ values: minsHistory(live), color: "#B3261E", dash: true }, { values: r.history, color: "#2747B0" }]);
  }
  $("csv").onclick = function () {
    if (!last) return;
    var rows = [["month", "paid", "interest", "still_owed"]].concat(last.rows.map(function (x) { return [PT.monthName(x.month), x.paid.toFixed(2), x.interest.toFixed(2), x.remaining.toFixed(2)]; }));
    PT.csv("debt-payoff-plan.csv", rows);
  };
  window.addEventListener("resize", function () { if (last) calc(); });
  drawRows(); calc();
})();
