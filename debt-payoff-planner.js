/* The Penny Table: Debt payoff planner. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="debt-payoff-planner"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>What you owe</h2>\n      <p class=\"hint\">Example numbers are filled in. Replace them with yours, or open a file you saved here before.</p>\n      <table class=\"debts\" id=\"debts-table\">\n        <thead><tr><th>Name</th><th>Balance</th><th>APR %</th><th>Minimum / mo</th><th><span class=\"sr\">Move or remove</span></th></tr></thead>\n        <tbody id=\"rows\"></tbody>\n      </table>\n      <button class=\"add\" id=\"add\" type=\"button\">+ Add a debt</button>\n      <div class=\"file-row\">\n        <button class=\"btn ghost small\" type=\"button\" id=\"save\">Save my debts (CSV)</button>\n        <label class=\"btn ghost small file-btn\">Open saved debts<input type=\"file\" id=\"open\" accept=\".csv,text/csv\" aria-label=\"Open a saved debts file\"></label>\n      </div>\n      <p class=\"seg-note\" id=\"open-note\">Saving downloads a file to your device. Nothing is sent to us. Our free debt list CSV template opens here too.</p>\n      <div class=\"field\">\n        <label for=\"budget\">What you can pay toward debt each month</label>\n        <div class=\"money\"><span>$</span><input id=\"budget\" inputmode=\"decimal\" value=\"550\" aria-describedby=\"budget-note\"></div>\n        <p class=\"seg-note\" id=\"budget-note\">Include all the minimums. Anything above them is your &ldquo;snowball&rdquo;, the extra that speeds things up.</p>\n      </div>\n      <div class=\"field\">\n        <span style=\"display:block;font-weight:700;margin-bottom:6px\" id=\"m-label\">Which debt gets the extra money first?</span>\n        <div class=\"seg\" role=\"group\" aria-labelledby=\"m-label\">\n          <button type=\"button\" data-m=\"avalanche\" aria-pressed=\"true\">Highest rate first</button>\n          <button type=\"button\" data-m=\"snowball\" aria-pressed=\"false\">Smallest balance first</button>\n          <button type=\"button\" data-m=\"custom\" aria-pressed=\"false\">My own order</button>\n        </div>\n        <p class=\"seg-note\" id=\"m-note\">Highest rate first (&ldquo;avalanche&rdquo;) costs less. Smallest first (&ldquo;snowball&rdquo;) gives quicker wins. Pick the one you&rsquo;ll keep up with.</p>\n      </div>\n      <div class=\"field\">\n        <span style=\"display:block;font-weight:700;margin-bottom:6px\">One-time extra payments <span style=\"font-weight:400;color:var(--ink-2)\">(optional)</span></span>\n        <div id=\"extras\"></div>\n        <button class=\"add\" id=\"add-extra\" type=\"button\">+ Add a one-time payment, like a tax refund or a bonus</button>\n      </div>\n    </div>\n    <div class=\"panel chart\" style=\"margin-top:22px\">\n      <h2>Total balance, month by month</h2>\n      <p class=\"hint\">Blue: your plan. Red dashed: paying only the minimums.</p>\n      <div id=\"chart\"></div>\n      <h2 style=\"margin-top:22px\">Your snowball, step by step</h2>\n      <p class=\"hint\">The extra above your minimums, and where it goes. Each time a debt is paid off, its minimum rolls in and the snowball grows.</p>\n      <div id=\"snow-chart\"></div>\n      <ol class=\"steps\" id=\"steps\"></ol>\n    </div>\n    <div class=\"panel chart\" style=\"margin-top:22px\">\n      <h2>What to pay each debt</h2>\n      <p class=\"hint\">Every payment, month by month. The highlighted amount is where that month&rsquo;s extra goes.</p>\n      <div class=\"sched-wrap\"><table class=\"sched\" id=\"sched-table\"><caption class=\"sr\">Payment schedule by debt</caption><thead id=\"sched-head\"></thead><tbody id=\"sched\"></tbody></table></div>\n      <button class=\"add\" id=\"sched-more\" type=\"button\" aria-expanded=\"false\">Show every month</button>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Your plan</span><span data-today></span></div>\n      <div class=\"sub\">Debt-free by</div>\n      <div class=\"big-date\" id=\"free-date\">&ndash;</div>\n      <div class=\"sub\" id=\"free-months\"></div>\n      <div id=\"progress\"></div>\n      <div id=\"lines\"></div>\n      <div class=\"row total\"><span>Estimated interest</span><span class=\"num\" id=\"interest\">&ndash;</span></div>\n      <div class=\"row\"><span>Your snowball to start</span><span class=\"num\" id=\"snow-start\">&ndash;</span></div>\n      <div class=\"compare\">\n        <div id=\"c-av\"><span>Highest rate first</span><b class=\"num\" id=\"av\"></b></div>\n        <div id=\"c-sn\"><span>Smallest first</span><b class=\"num\" id=\"sn\"></b></div>\n      </div>\n      <div class=\"row\" style=\"margin-top:10px\"><span>Minimums only</span><span class=\"num short\" id=\"mins\"></span></div>\n      <div id=\"warn\"></div>\n      <div id=\"help\"></div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my plan (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download the schedule (CSV)</button>\n      </div>\n      <p class=\"not-advice\">An estimate for education, not financial advice. Your lender&rsquo;s numbers may differ.</p>\n    </div>\n  </aside>\n</div>\n";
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
// avalanche = highest APR, custom = the order the debts are listed in).
// Freed-up minimums roll into the target.
// opts.extras: one-time extra payments, [{ month: 3, amount: 1200 }] (month 1 = the first month).
// Each month's row also lists what went to every debt (perDebt), which debt got the
// extra (target) and how much went to it above its minimum (snowball).
(function (root) {
  function simulate(debts, budget, method, maxMonths, opts) {
    maxMonths = maxMonths || 600;
    opts = opts || {};
    var d = debts.map(function (x, i) { return { name: x.name, bal: +x.balance || 0, apr: +x.apr || 0, min: +x.min || 0, idx: i, paidOffMonth: null, start: +x.balance || 0 }; })
                 .filter(function (x) { return x.bal > 0; });
    var minSum = d.reduce(function (s, x) { return s + x.min; }, 0);
    if (budget < minSum) return { error: "short", minSum: minSum };
    var extras = {};
    (opts.extras || []).forEach(function (e) { var m = Math.round(+e.month), a = +e.amount || 0; if (m >= 1 && a > 0) extras[m] = (extras[m] || 0) + a; });
    var cmp = method === "avalanche" ? function (a, b) { return b.apr - a.apr || a.bal - b.bal; }
            : method === "custom" ? function (a, b) { return a.idx - b.idx; }
            : function (a, b) { return a.bal - b.bal || b.apr - a.apr; };
    var months = 0, totalInterest = 0, history = [], rows = [];
    history.push(d.reduce(function (s, x) { return s + x.bal; }, 0));
    while (d.some(function (x) { return x.bal > 0.005; }) && months < maxMonths) {
      months++;
      var interest = 0, paidBy = {}, intBy = {};
      d.forEach(function (x) { paidBy[x.idx] = 0; intBy[x.idx] = 0; if (x.bal > 0) { var i = x.bal * x.apr / 100 / 12; x.bal += i; interest += i; intBy[x.idx] = i; } });
      totalInterest += interest;
      var oneTime = extras[months] || 0;
      var left = budget + oneTime, paid = 0;
      d.forEach(function (x) { if (x.bal > 0) { var p = Math.min(x.min, x.bal); x.bal -= p; left -= p; paid += p; paidBy[x.idx] += p; } });
      var order = d.filter(function (x) { return x.bal > 0.005; });
      order.sort(cmp);
      var target = order.length ? order[0].name : null, snowball = 0;
      for (var k = 0; k < order.length && left > 0.005; k++) {
        var p2 = Math.min(left, order[k].bal); order[k].bal -= p2; left -= p2; paid += p2; paidBy[order[k].idx] += p2; snowball += p2;
      }
      d.forEach(function (x) { if (x.bal <= 0.005 && x.paidOffMonth === null) { x.bal = 0; x.paidOffMonth = months; } });
      var remaining = d.reduce(function (s, x) { return s + x.bal; }, 0);
      history.push(remaining);
      rows.push({ month: months, paid: paid, interest: interest, remaining: remaining, target: target, snowball: snowball, oneTime: oneTime,
                  perDebt: d.map(function (x) { return { name: x.name, paid: paidBy[x.idx], interest: intBy[x.idx], balance: x.bal }; }) });
    }
    // The snowball, step by step: when a debt is paid off, its minimum rolls into the next target.
    var done = d.filter(function (x) { return x.paidOffMonth !== null; }).sort(function (a, b) { return a.paidOffMonth - b.paidOffMonth || a.idx - b.idx; });
    var steps = done.map(function (x) {
      var next = rows[x.paidOffMonth], nextName = null, nextPay = 0;
      if (next && next.target) {
        nextName = next.target;
        next.perDebt.forEach(function (p) { if (p.name === nextName) nextPay = p.paid; });
      }
      return { month: x.paidOffMonth, name: x.name, freedMin: x.min, next: nextName, nextPayment: nextPay };
    });
    return { months: months, totalInterest: totalInterest, history: history, rows: rows, steps: steps,
             startTotal: d.reduce(function (s, x) { return s + x.start; }, 0),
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
  // Month 1 of the plan is next month (PT.monthName(1)), as in the rest of the site.
  var extras = [], method = "avalanche", last = null, showAll = false, rowsEl = document.getElementById("rows");
  var $ = function (id) { return document.getElementById(id); };
  var NOTES = {
    avalanche: "Highest rate first (&ldquo;avalanche&rdquo;) costs less. Smallest first (&ldquo;snowball&rdquo;) gives quicker wins. Pick the one you&rsquo;ll keep up with.",
    snowball: "Smallest balance first (&ldquo;snowball&rdquo;) pays off your first debts sooner, so you see progress early. It can cost a little more interest than highest rate first.",
    custom: "The extra goes to your debts in the order listed. Use the arrows to move a debt up or down, for example a card with a fee you want gone first."
  };

  function drawRows() {
    rowsEl.innerHTML = "";
    $("debts-table").className = "debts" + (method === "custom" ? " custom" : "");
    debts.forEach(function (d, i) {
      var n = PT.esc(d.name), tr = document.createElement("tr");
      tr.innerHTML =
        '<td data-label="Name"><input type="text" aria-label="Debt name" value="' + n + '" data-k="name" data-i="' + i + '"></td>' +
        '<td data-label="Balance $"><input inputmode="decimal" aria-label="Balance for ' + n + '" value="' + d.balance + '" data-k="balance" data-i="' + i + '"></td>' +
        '<td data-label="APR %"><input inputmode="decimal" aria-label="APR for ' + n + '" value="' + d.apr + '" data-k="apr" data-i="' + i + '"></td>' +
        '<td data-label="Minimum $"><input inputmode="decimal" aria-label="Minimum payment for ' + n + '" value="' + d.min + '" data-k="min" data-i="' + i + '"></td>' +
        '<td class="row-btns"><button class="mv" type="button" aria-label="Move ' + n + ' up" data-mv="-1" data-i="' + i + '"' + (i ? "" : " disabled") + '>&uarr;</button>' +
        '<button class="mv" type="button" aria-label="Move ' + n + ' down" data-mv="1" data-i="' + i + '"' + (i < debts.length - 1 ? "" : " disabled") + '>&darr;</button>' +
        '<button class="rm" type="button" aria-label="Remove ' + n + '" data-rm="' + i + '">&times;</button></td>';
      rowsEl.appendChild(tr);
    });
  }
  rowsEl.addEventListener("input", function (e) { var t = e.target, k = t.dataset.k; if (!k) return; debts[+t.dataset.i][k] = k === "name" ? t.value : PT.num(t.value); calc(); });
  rowsEl.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.rm !== undefined) { debts.splice(+b.dataset.rm, 1); drawRows(); calc(); return; }
    if (b.dataset.mv) {
      var i = +b.dataset.i, j = i + +b.dataset.mv; if (j < 0 || j >= debts.length) return;
      var t = debts[i]; debts[i] = debts[j]; debts[j] = t; drawRows(); calc();
      var again = rowsEl.querySelector('[data-mv="' + b.dataset.mv + '"][data-i="' + j + '"]');
      (again && !again.disabled ? again : rowsEl.querySelector('[data-i="' + j + '"].mv:not([disabled])')).focus();
    }
  });
  $("add").onclick = function () { debts.push({ name: "Debt " + (debts.length + 1), balance: 0, apr: 0, min: 0 }); drawRows(); calc(); rowsEl.querySelector("tr:last-child input").focus(); };
  $("budget").addEventListener("input", calc);
  document.querySelectorAll(".seg button").forEach(function (b) {
    b.onclick = function () {
      method = b.dataset.m; $("m-note").innerHTML = NOTES[method];
      document.querySelectorAll(".seg button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      drawRows(); calc();
    };
  });

  // One-time extra payments ("snowflakes"): an amount in a chosen month.
  function monthOptions(sel) {
    var o = "";
    for (var m = 1; m <= 36; m++) o += '<option value="' + m + '"' + (m === sel ? " selected" : "") + ">" + PT.monthName(m) + "</option>";
    return o;
  }
  function drawExtras() {
    $("extras").innerHTML = extras.map(function (x, i) {
      return '<div class="extra-row"><div class="money"><span>$</span><input inputmode="decimal" aria-label="Extra payment amount" value="' + x.amount + '" data-x="amount" data-i="' + i + '"></div>' +
        '<select aria-label="Month of the extra payment" data-x="month" data-i="' + i + '">' + monthOptions(x.month) + "</select>" +
        '<button class="rm" type="button" aria-label="Remove this extra payment" data-xrm="' + i + '">&times;</button></div>';
    }).join("");
  }
  $("extras").addEventListener("input", function (e) { var t = e.target, k = t.dataset.x; if (!k) return; extras[+t.dataset.i][k] = PT.num(t.value); calc(); });
  $("extras").addEventListener("change", function (e) { var t = e.target, k = t.dataset.x; if (!k) return; extras[+t.dataset.i][k] = PT.num(t.value); calc(); });
  $("extras").addEventListener("click", function (e) { var i = e.target.dataset.xrm; if (i === undefined) return; extras.splice(+i, 1); drawExtras(); calc(); });
  $("add-extra").onclick = function () { extras.push({ amount: 500, month: 4 }); drawExtras(); calc(); $("extras").querySelector(".extra-row:last-child input").focus(); };

  function minsHistory(ds) {
    var h = [], b = ds.map(function (d) { return { bal: d.balance, apr: d.apr, min: d.min }; });
    h.push(b.reduce(function (s, x) { return s + x.bal; }, 0));
    for (var m = 0; m < 600 && b.some(function (x) { return x.bal > 0.005; }); m++) {
      b.forEach(function (x) { if (x.bal > 0) { x.bal += x.bal * x.apr / 1200; x.bal -= Math.min(x.min, x.bal); } });
      h.push(b.reduce(function (s, x) { return s + x.bal; }, 0));
    }
    return h;
  }
  function opts() { return { extras: extras }; }

  function drawSchedule(r, all) {
    var names = r.rows.length ? r.rows[0].perDebt.map(function (p) { return p.name; }) : [];
    $("sched-head").innerHTML = "<tr><th>Month</th>" + names.map(function (n) { return "<th>" + PT.esc(n) + "</th>"; }).join("") + "<th>Interest</th><th>Still owed</th></tr>";
    var rows = (all || showAll) ? r.rows : r.rows.slice(0, 12);
    $("sched").innerHTML = rows.map(function (x) {
      return "<tr><td>" + PT.monthName(x.month) + (x.oneTime ? ' <span class="tag-x">+' + PT.money(x.oneTime) + "</span>" : "") + "</td>" +
        x.perDebt.map(function (p) {
          var hot = p.name === x.target && x.snowball > 0.005;
          return '<td class="num' + (hot ? " hot" : "") + '">' + (p.paid > 0.004 ? PT.money(p.paid) : "&ndash;") + "</td>";
        }).join("") +
        '<td class="num">' + PT.money(x.interest) + '</td><td class="num">' + PT.money(x.remaining) + "</td></tr>";
    }).join("");
    $("sched-more").style.display = r.rows.length > 12 ? "" : "none";
    $("sched-more").textContent = showAll ? "Show the first 12 months" : "Show every month (" + PT.duration(r.months) + ")";
    $("sched-more").setAttribute("aria-expanded", showAll);
  }
  $("sched-more").onclick = function () { showAll = !showAll; if (last) drawSchedule(last); };

  function drawSteps(r) {
    var first = r.rows[0], out = [];
    if (first && first.target) out.push("<li><b>" + PT.monthName(1) + ":</b> " + PT.money(first.snowball - (first.oneTime || 0)) + " above your minimums goes to <b>" + PT.esc(first.target) + "</b>.</li>");
    r.steps.forEach(function (s) {
      var line = "<li><b>" + PT.monthName(s.month) + ":</b> " + PT.esc(s.name) + " is paid off.";
      if (s.next) line += " Its " + PT.money(s.freedMin) + " minimum rolls in, so <b>" + PT.esc(s.next) + "</b> gets " + PT.money(s.nextPayment) + " a month.";
      else line += " That&rsquo;s the last one.";
      out.push(line + "</li>");
    });
    $("steps").innerHTML = out.join("");
    // The last month only pays what is left, so it is left off the chart.
    var snowRows = r.rows.length > 1 ? r.rows.slice(0, -1) : r.rows;
    PT.lineChart($("snow-chart"), [{ values: [0].concat(snowRows.map(function (x) { return x.snowball - (x.oneTime || 0); })), color: "#2747B0" }]);
  }

  function calc() {
    var budget = PT.num($("budget").value), live = debts.filter(function (d) { return d.balance > 0; });
    $("warn").innerHTML = ""; $("help").innerHTML = ""; $("progress").innerHTML = "";
    if (!live.length) { $("free-date").textContent = "Add a debt"; return; }
    var r = PT.payoff.simulate(debts, budget, method, 600, opts());
    if (r.error) {
      $("warn").innerHTML = '<div class="warn">Your minimums add up to ' + PT.money(r.minSum) + " a month, more than " + PT.money(budget) + ". Raise the monthly amount to at least " + PT.money(r.minSum) + ", or ask your lenders about lower payments.</div>";
      $("help").innerHTML = PT.help("debt");
      return;
    }
    last = r;
    var stuck = live.some(function (d) { return d.min > 0 && d.min <= d.balance * d.apr / 1200; });
    $("free-date").textContent = r.neverEnds ? "Not at this amount" : PT.monthName(r.months);
    $("free-months").textContent = r.neverEnds ? "Interest grows faster than the payments." : PT.duration(r.months) + " from now";
    $("interest").textContent = PT.money(r.totalInterest);
    $("snow-start").textContent = PT.money(r.rows.length ? r.rows[0].snowball - (r.rows[0].oneTime || 0) : 0) + " a month";
    $("lines").innerHTML = r.order.map(function (d) { return '<div class="row"><span>' + PT.esc(d.name) + " " + d.apr + '%</span><span class="num">' + (d.paidOffMonth ? "paid " + PT.monthName(d.paidOffMonth) : "&ndash;") + "</span></div>"; }).join("");
    var start = live.reduce(function (s, d) { return s + (d.start > 0 ? d.start : 0); }, 0);
    if (start > 0) {
      var now = live.reduce(function (s, d) { return s + d.balance; }, 0), done = Math.max(0, start - now), pct = Math.min(100, Math.round(done / start * 100));
      $("progress").innerHTML = '<div class="progress"><div class="sub">Paid down since you started: <b>' + PT.money(done) + "</b> of " + PT.money(start) + '</div><div class="bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div></div>';
    }
    var av = PT.payoff.simulate(debts, budget, "avalanche", 600, opts()), sn = PT.payoff.simulate(debts, budget, "snowball", 600, opts()), mo = PT.payoff.minimumsOnly(live);
    $("av").textContent = av.months + " mo · " + PT.money(av.totalInterest);
    $("sn").textContent = sn.months + " mo · " + PT.money(sn.totalInterest);
    $("c-av").className = method === "avalanche" ? "on" : ""; $("c-sn").className = method === "snowball" ? "on" : "";
    $("mins").textContent = (mo.months >= 600 || stuck) ? "never pays off" : mo.months + " mo · " + PT.money(mo.totalInterest);
    if (stuck || r.neverEnds || r.months > 60) $("help").innerHTML = PT.help("debt");
    if (stuck) $("warn").innerHTML = '<div class="warn">At least one minimum is smaller than that debt&rsquo;s monthly interest, so paying only that minimum never clears it.</div>';
    PT.lineChart($("chart"), [{ values: minsHistory(live), color: "#B3261E", dash: true }, { values: r.history, color: "#2747B0" }]);
    drawSteps(r);
    drawSchedule(r);
  }

  // Save and open: a CSV on the person's own device. Same columns as the free debt list template, plus start_balance.
  $("save").onclick = function () {
    var rows = [["debt", "balance", "apr_percent", "minimum_payment", "paid_off_date", "start_balance"]].concat(debts.map(function (d) {
      return [d.name, d.balance, d.apr, d.min, "", d.start > 0 ? d.start : d.balance];
    }));
    PT.csv("my-debts.csv", rows);
  };
  function parseCSV(text) {
    var rows = [], row = [], cell = "", q = false;
    text = text.replace(/^﻿/, "");
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return x.trim(); }); });
  }
  $("open").addEventListener("change", function (e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      var rows = parseCSV(String(rd.result)), head = (rows.shift() || []).map(function (h) { return h.trim().toLowerCase(); });
      var col = function (names) { for (var k = 0; k < names.length; k++) { var i = head.indexOf(names[k]); if (i >= 0) return i; } return -1; };
      var cN = col(["debt", "name", "creditor"]), cB = col(["balance"]), cA = col(["apr_percent", "apr", "rate"]), cM = col(["minimum_payment", "minimum", "min", "payment"]), cS = col(["start_balance"]);
      if (cB < 0) { $("open-note").textContent = "That file doesn't have a balance column. Use a file saved here, or our free debt list template."; return; }
      var got = rows.map(function (r, i) {
        return { name: (cN >= 0 && r[cN] ? r[cN].trim() : "Debt " + (i + 1)), balance: PT.num(r[cB]), apr: cA >= 0 ? PT.num(r[cA]) : 0, min: cM >= 0 ? PT.num(r[cM]) : 0, start: cS >= 0 ? PT.num(r[cS]) : 0 };
      }).filter(function (d) { return d.balance > 0 || d.start > 0; });
      if (!got.length) { $("open-note").textContent = "No debts with a balance were found in that file."; return; }
      debts = got; drawRows(); calc();
      $("open-note").textContent = "Opened " + f.name + ". Update each balance from your latest statement to see your progress. Nothing was sent anywhere.";
      e.target.value = "";
    };
    rd.readAsText(f);
  });

  $("csv").onclick = function () {
    if (!last) return;
    var names = last.rows.length ? last.rows[0].perDebt.map(function (p) { return p.name; }) : [];
    var rows = [["month", "extra_goes_to", "one_time_extra"].concat(names.map(function (n) { return n + " payment"; }), names.map(function (n) { return n + " balance"; }), ["total_paid", "interest", "still_owed"])];
    last.rows.forEach(function (x) {
      rows.push([PT.monthName(x.month), x.snowball > 0.005 ? x.target : "", x.oneTime ? x.oneTime.toFixed(2) : ""]
        .concat(x.perDebt.map(function (p) { return p.paid.toFixed(2); }), x.perDebt.map(function (p) { return p.balance.toFixed(2); }),
                [x.paid.toFixed(2), x.interest.toFixed(2), x.remaining.toFixed(2)]));
    });
    PT.csv("debt-payoff-schedule.csv", rows);
  };
  // The printed plan shows every month of the schedule.
  window.addEventListener("beforeprint", function () { if (last) drawSchedule(last, true); });
  window.addEventListener("afterprint", function () { if (last) drawSchedule(last); });
  window.addEventListener("resize", function () { if (last) calc(); });
  drawRows(); drawExtras(); calc();
})();
