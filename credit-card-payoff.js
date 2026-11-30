/* The Penny Table: Credit card payoff calculator. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="credit-card-payoff"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>Your card</h2>\n      <p class=\"hint\">Example numbers are filled in. Your statement shows the balance, APR and minimum payment rule.</p>\n      <div class=\"fields2\">\n        <div class=\"fld\"><label for=\"bal\">Balance</label><div class=\"money\"><span>$</span><input id=\"bal\" inputmode=\"decimal\" value=\"5000\"></div></div>\n        <div class=\"fld\"><label for=\"apr\">APR %</label><div class=\"money\"><span>%</span><input id=\"apr\" inputmode=\"decimal\" value=\"24.99\"></div></div>\n      </div>\n      <div class=\"field\">\n        <label for=\"pay\">A fixed amount you could pay each month</label>\n        <div class=\"money\"><span>$</span><input id=\"pay\" inputmode=\"decimal\" value=\"200\"></div>\n      </div>\n      <details class=\"how\" style=\"margin-top:20px\">\n        <summary>Minimum payment rule (change to match your statement)</summary>\n        <div class=\"fields2\">\n          <div class=\"fld\"><label for=\"mpct\">Percent of balance, plus interest</label><div class=\"money\"><span>%</span><input id=\"mpct\" inputmode=\"decimal\" value=\"1\"></div></div>\n          <div class=\"fld\"><label for=\"mfloor\">But never less than</label><div class=\"money\"><span>$</span><input id=\"mfloor\" inputmode=\"decimal\" value=\"35\"></div></div>\n        </div>\n      </details>\n    </div>\n    <div class=\"panel chart\" style=\"margin-top:22px\">\n      <h2>Balance over time</h2>\n      <p class=\"hint\">Blue: your fixed payment. Red dashed: minimum only.</p>\n      <div id=\"chart\"></div>\n      <h2 style=\"margin-top:22px;font-size:20px\">Payment to clear it by a date</h2>\n      <table class=\"sched\"><thead><tr><th>Paid off in</th><th>Each month</th><th>Total interest</th></tr></thead><tbody id=\"goal\"></tbody></table>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Your card</span><span data-today></span></div>\n      <div class=\"sub\">Paying <span id=\"pay-echo\"></span> a month, it&rsquo;s paid off by</div>\n      <div class=\"big-date\" id=\"fixed-date\">&ndash;</div>\n      <div class=\"sub\" id=\"fixed-months\"></div>\n      <div class=\"row\"><span>Interest</span><span class=\"num\" id=\"fixed-int\"></span></div>\n      <div class=\"row\"><span>Total you pay</span><span class=\"num\" id=\"fixed-total\"></span></div>\n      <div class=\"row total\"><span>Minimum only</span><span class=\"num short\" id=\"min-months\"></span></div>\n      <div class=\"row\"><span>First minimum payment</span><span class=\"num\" id=\"min-first\"></span></div>\n      <div class=\"row\"><span>Interest, minimum only</span><span class=\"num short\" id=\"min-int\"></span></div>\n      <div class=\"row\"><span>Saved vs minimum only</span><span class=\"num good\" id=\"saved\"></span></div>\n      <div id=\"warn\"></div>\n      <div id=\"help\"></div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my plan (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV</button>\n      </div>\n      <p class=\"not-advice\">An estimate for education, not financial advice. Card companies may compound daily, so real numbers can differ a little.</p>\n    </div>\n  </aside>\n</div>\n";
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

// Credit card payoff math. Runs in the browser only.
(function (root) {
  // opts: {balance, apr, mode: "fixed"|"minimum", payment, minPct, minFloor}
  // "minimum" models the common card formula: a % of the balance plus that
  // month's interest, never less than a floor (or the whole balance if smaller).
  function payoff(opts) {
    var bal = +opts.balance || 0, r = (+opts.apr || 0) / 1200, max = opts.maxMonths || 1200;
    var months = 0, interestTotal = 0, paidTotal = 0, rows = [];
    if (opts.mode === "fixed" && bal > 0 && (+opts.payment || 0) <= bal * r) {
      return { never: true, firstInterest: bal * r };
    }
    while (bal > 0.005 && months < max) {
      months++;
      var interest = bal * r;
      bal += interest; interestTotal += interest;
      var pay;
      if (opts.mode === "minimum") {
        pay = Math.max(+opts.minFloor || 0, (bal - interest) * (+opts.minPct || 0) / 100 + interest);
      } else {
        pay = +opts.payment || 0;
      }
      pay = Math.min(pay, bal);
      bal -= pay; paidTotal += pay;
      rows.push({ month: months, payment: pay, interest: interest, remaining: Math.max(bal, 0) });
    }
    return { never: months >= max, months: months, interest: interestTotal, paid: paidTotal,
             firstPayment: rows.length ? rows[0].payment : 0, rows: rows };
  }
  // Closed form for a fixed payment (used to cross-check the month-by-month loop).
  function monthsClosedForm(balance, apr, payment) {
    var r = apr / 1200;
    if (r === 0) return balance / payment;
    return -Math.log(1 - r * balance / payment) / Math.log(1 + r);
  }
  // Fixed payment needed to clear the balance in n months.
  function paymentForMonths(balance, apr, n) {
    var r = apr / 1200;
    if (r === 0) return balance / n;
    return balance * r / (1 - Math.pow(1 + r, -n));
  }
  root.PT = root.PT || {};
  root.PT.card = { payoff: payoff, monthsClosedForm: monthsClosedForm, paymentForMonths: paymentForMonths };
})(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); }, last = null;
  ["bal", "apr", "pay", "mpct", "mfloor"].forEach(function (id) { $(id).addEventListener("input", calc); });
  function calc() {
    var bal = PT.num($("bal").value), apr = PT.num($("apr").value), pay = PT.num($("pay").value);
    var minOpts = { balance: bal, apr: apr, mode: "minimum", minPct: PT.num($("mpct").value), minFloor: PT.num($("mfloor").value) };
    var fixed = PT.card.payoff({ balance: bal, apr: apr, mode: "fixed", payment: pay });
    var mins = PT.card.payoff(minOpts);
    $("warn").innerHTML = ""; $("help").innerHTML = ""; $("pay-echo").textContent = PT.money(pay);
    if (bal <= 0) { $("fixed-date").textContent = "Enter a balance"; return; }
    if (fixed.never) {
      $("fixed-date").textContent = "Never at this amount";
      $("fixed-months").textContent = "";
      ["fixed-int", "fixed-total", "saved"].forEach(function (id) { $(id).textContent = "–"; });
      $("warn").innerHTML = '<div class="warn">This card adds about ' + PT.money(fixed.firstInterest) + " of interest a month. A payment at or below that never lowers the balance.</div>";
      last = null;
    } else {
      last = fixed;
      $("fixed-date").textContent = PT.monthName(fixed.months);
      $("fixed-months").textContent = PT.duration(fixed.months) + " from now";
      $("fixed-int").textContent = PT.money(fixed.interest);
      $("fixed-total").textContent = PT.money(fixed.paid);
    }
    if (mins.never) { $("min-months").textContent = "over 100 years"; $("min-int").textContent = "–"; }
    else { $("min-months").textContent = PT.duration(mins.months); $("min-int").textContent = PT.money(mins.interest); }
    $("min-first").textContent = PT.money(mins.firstPayment);
    if (!fixed.never && !mins.never) {
      var diff = mins.interest - fixed.interest;
      $("saved").textContent = diff > 0 ? PT.money(diff) : "about the same";
      if (pay < mins.firstPayment) $("warn").innerHTML = '<div class="warn">Your fixed amount is below this month&rsquo;s minimum (' + PT.money(mins.firstPayment) + "). Pay at least the minimum to avoid late fees.</div>";
    }
    if (fixed.never || fixed.months > 60 || pay < mins.firstPayment) $("help").innerHTML = PT.help("card");
    $("goal").innerHTML = [12, 24, 36, 60].map(function (n) {
      var p = PT.card.paymentForMonths(bal, apr, n);
      return "<tr><td>" + PT.duration(n) + '</td><td class="num">' + PT.money(p) + '</td><td class="num">' + PT.money(p * n - bal) + "</td></tr>";
    }).join("");
    var series = [];
    if (!mins.never) series.push({ values: [bal].concat(mins.rows.map(function (r) { return r.remaining; })), color: "#B3261E", dash: true });
    if (!fixed.never) series.push({ values: [bal].concat(fixed.rows.map(function (r) { return r.remaining; })), color: "#2747B0" });
    if (series.length) PT.lineChart($("chart"), series);
  }
  $("csv").onclick = function () {
    if (!last) return;
    PT.csv("credit-card-payoff.csv", [["month", "payment", "interest", "balance_after"]].concat(last.rows.map(function (r) {
      return [PT.monthName(r.month), r.payment.toFixed(2), r.interest.toFixed(2), r.remaining.toFixed(2)];
    })));
  };
  window.addEventListener("resize", calc);
  calc();
})();
