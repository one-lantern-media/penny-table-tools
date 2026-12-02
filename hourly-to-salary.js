/* The Penny Table: Hourly to salary calculator. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="hourly-to-salary"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>Your pay</h2>\n      <p class=\"hint\">Example numbers are filled in. All amounts are before tax.</p>\n      <div class=\"seg-wrap\" style=\"margin-top:0\">\n        <p id=\"m-label\" style=\"font-weight:700;margin:0 0 8px\">What do you know?</p>\n        <div class=\"seg\" role=\"group\" aria-labelledby=\"m-label\">\n          <button type=\"button\" data-mode=\"hourly\" aria-pressed=\"true\">My hourly pay</button>\n          <button type=\"button\" data-mode=\"yearly\" aria-pressed=\"false\">My yearly pay</button>\n        </div>\n      </div>\n      <div class=\"fields2\" style=\"margin-top:18px\">\n        <div class=\"fld\" id=\"rate-box\"><label for=\"rate\">Pay per hour</label><div class=\"money\"><span>$</span><input id=\"rate\" inputmode=\"decimal\" value=\"20\"></div></div>\n        <div class=\"fld\" id=\"yearly-box\" hidden><label for=\"yearly\">Pay per year</label><div class=\"money\"><span>$</span><input id=\"yearly\" inputmode=\"decimal\" value=\"41600\"></div></div>\n        <div class=\"fld\"><label for=\"hours\">Hours a week</label><input id=\"hours\" inputmode=\"decimal\" value=\"40\"></div>\n        <div class=\"fld\"><label for=\"off\">Unpaid weeks off a year</label><input id=\"off\" inputmode=\"decimal\" value=\"0\"></div>\n      </div>\n      <p class=\"seg-note\">Paid holidays and paid time off count as paid weeks, so leave them out. Only count time off you aren&rsquo;t paid for.</p>\n      <details class=\"how\" style=\"margin-top:20px\">\n        <summary>True hourly rate: take out the commute (optional)</summary>\n        <p class=\"seg-note\">Getting to work costs time and money. Add them to see what each hour really pays.</p>\n        <div class=\"fields2\">\n          <div class=\"fld\"><label for=\"c-hours\">Commute hours a week, both ways</label><input id=\"c-hours\" inputmode=\"decimal\" value=\"0\"></div>\n          <div class=\"fld\"><label for=\"c-cost\">Commute cost a week (gas, parking, fares)</label><div class=\"money\"><span>$</span><input id=\"c-cost\" inputmode=\"decimal\" value=\"0\"></div></div>\n        </div>\n      </details>\n    </div>\n    <div class=\"panel\" style=\"margin-top:22px\">\n      <h2>Hourly pay to yearly pay, $10 to $40 an hour</h2>\n      <p class=\"hint\" id=\"tbl-note\">Before tax, at 40 hours a week and 52 paid weeks.</p>\n      <div class=\"sched-wrap\"><table class=\"sched\" id=\"tbl\"></table></div>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Before tax</span><span data-today></span></div>\n      <div class=\"sub\" id=\"head-sub\">Yearly pay</div>\n      <div class=\"big-date\" id=\"head\">&ndash;</div>\n      <div class=\"sub\" id=\"head-2\"></div>\n      <div class=\"row\"><span>Per hour</span><span class=\"num\" id=\"r-hour\"></span></div>\n      <div class=\"row\"><span>Per week</span><span class=\"num\" id=\"r-week\"></span></div>\n      <div class=\"row\"><span>Every 2 weeks</span><span class=\"num\" id=\"r-biweek\"></span></div>\n      <div class=\"row\"><span>Twice a month</span><span class=\"num\" id=\"r-semi\"></span></div>\n      <div class=\"row\"><span>Per month</span><span class=\"num\" id=\"r-month\"></span></div>\n      <div class=\"row total\"><span>Per year</span><span class=\"num\" id=\"r-year\"></span></div>\n      <div id=\"true-out\"></div>\n      <div class=\"note-line\">These are amounts before tax. To see what lands in your account, use the <a href=\"/page/tools/take-home-pay\">take-home pay calculator</a>.</div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my numbers (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV</button>\n      </div>\n      <p class=\"not-advice\">For education, not financial advice. Your pay stub and job offer have the real figures.</p>\n    </div>\n  </aside>\n</div>\n";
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

// Hourly to salary, both ways. Runs in the browser only. All amounts are before tax.
(function (root) {
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  // rate: $ an hour; hours: a week; weeks: paid weeks a year (52 minus unpaid weeks off; paid holidays and paid time off count as paid weeks).
  function fromHourly(o) {
    var rate = Math.max(0, +o.rate || 0), hours = Math.max(0, +o.hours || 0), weeks = Math.min(52, Math.max(0, o.weeks == null ? 52 : +o.weeks));
    var weekly = rate * hours, yearly = weekly * weeks;
    return { hourly: r2(rate), weekly: r2(weekly), biweekly: r2(yearly / 26), semimonthly: r2(yearly / 24), monthly: r2(yearly / 12), yearly: r2(yearly), daily: r2(hours ? weekly / 5 : 0) };
  }
  function fromYearly(o) {
    var yearly = Math.max(0, +o.yearly || 0), hours = Math.max(0, +o.hours || 0), weeks = Math.min(52, Math.max(0, o.weeks == null ? 52 : +o.weeks));
    var rate = hours > 0 && weeks > 0 ? yearly / (hours * weeks) : 0;
    return fromHourly({ rate: rate, hours: hours, weeks: weeks });
  }
  // "True hourly rate": pay minus what getting to work costs, over work hours plus commute hours.
  function trueRate(o) {
    var p = fromHourly(o), weeks = o.weeks == null ? 52 : +o.weeks;
    var hoursY = (+o.hours || 0) * weeks, commuteHoursY = Math.max(0, +o.commuteHours || 0) * weeks, costY = Math.max(0, +o.commuteCost || 0) * weeks;
    var t = hoursY + commuteHoursY > 0 ? (p.yearly - costY) / (hoursY + commuteHoursY) : 0;
    return { trueHourly: r2(t), yearlyAfterCommute: r2(p.yearly - costY), commuteCostYearly: r2(costY), commuteHoursYearly: commuteHoursY };
  }
  // Gross pay per paycheck for an hourly worker: regular hours plus overtime at time and a half (federal FLSA rule), averaged per check.
  function perCheck(o) {
    var rate = Math.max(0, +o.rate || 0), weekly = rate * Math.max(0, +o.hours || 0) + rate * 1.5 * Math.max(0, +o.otHours || 0);
    return r2(weekly * 52 / (+o.perYear || 26));
  }
  function table(from, to, hours) {
    var out = []; for (var r = from; r <= to; r++) out.push(fromHourly({ rate: r, hours: hours || 40, weeks: 52 }));
    return out;
  }
  root.PT = root.PT || {};
  root.PT.hourly = { fromHourly: fromHourly, fromYearly: fromYearly, trueRate: trueRate, perCheck: perCheck, table: table };
})(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); }, mode = "hourly", last = null;
  var m = function (v) { return PT.money(v, true); };
  document.querySelector(".seg").addEventListener("click", function (e) {
    var k = e.target.dataset.mode; if (!k) return;
    if (k !== mode && last) { if (k === "yearly") $("yearly").value = last.p.yearly.toFixed(0); else $("rate").value = last.p.hourly.toFixed(2); }
    mode = k;
    document.querySelectorAll(".seg button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.mode === k); });
    $("rate-box").hidden = k !== "hourly"; $("yearly-box").hidden = k !== "yearly"; calc();
  });
  document.querySelector(".inputs").addEventListener("input", calc);
  function calc() {
    var hours = PT.num($("hours").value), weeks = Math.max(0, 52 - Math.min(52, PT.num($("off").value)));
    var p = mode === "hourly" ? PT.hourly.fromHourly({ rate: PT.num($("rate").value), hours: hours, weeks: weeks })
                              : PT.hourly.fromYearly({ yearly: PT.num($("yearly").value), hours: hours, weeks: weeks });
    $("head-sub").textContent = mode === "hourly" ? "Yearly pay" : "Hourly pay";
    $("head").textContent = mode === "hourly" ? PT.money(p.yearly) : m(p.hourly);
    $("head-2").textContent = mode === "hourly" ? "a year, before tax" : "an hour, before tax";
    $("r-hour").textContent = m(p.hourly); $("r-week").textContent = m(p.weekly); $("r-biweek").textContent = m(p.biweekly);
    $("r-semi").textContent = m(p.semimonthly); $("r-month").textContent = m(p.monthly); $("r-year").textContent = m(p.yearly);
    var ch = PT.num($("c-hours").value), cc = PT.num($("c-cost").value), t = null;
    if (ch > 0 || cc > 0) {
      t = PT.hourly.trueRate({ rate: p.hourly, hours: hours, weeks: weeks, commuteHours: ch, commuteCost: cc });
      $("true-out").innerHTML = '<div class="row"><span>True hourly rate<br><small>after ' + PT.money(t.commuteCostYearly) + " a year and " + Math.round(t.commuteHoursYearly) +
        ' hours of commuting</small></span><span class="num">' + m(t.trueHourly) + "</span></div>";
    } else $("true-out").innerHTML = "";
    last = { p: p, t: t, hours: hours, weeks: weeks };
    table(hours || 40, weeks);
  }
  function table(hours, weeks) {
    var rows = "", r;
    for (r = 10; r <= 40; r++) {
      var x = PT.hourly.fromHourly({ rate: r, hours: hours, weeks: weeks });
      rows += "<tr><td>$" + r + "</td><td>" + PT.money(x.weekly) + "</td><td>" + PT.money(x.monthly) + "</td><td>" + PT.money(x.yearly) + "</td></tr>";
    }
    $("tbl").innerHTML = "<thead><tr><th>Per hour</th><th>Per week</th><th>Per month</th><th>Per year</th></tr></thead><tbody>" + rows + "</tbody>";
    $("tbl-note").textContent = "Before tax, at " + hours + " hours a week and " + weeks + " paid weeks a year. Change the hours above and the table follows.";
  }
  $("csv").onclick = function () {
    if (!last) return;
    var p = last.p, out = [["item", "amount_before_tax"], ["hours_a_week", last.hours], ["paid_weeks_a_year", last.weeks], ["per_hour", p.hourly.toFixed(2)], ["per_week", p.weekly.toFixed(2)],
      ["every_2_weeks", p.biweekly.toFixed(2)], ["twice_a_month", p.semimonthly.toFixed(2)], ["per_month", p.monthly.toFixed(2)], ["per_year", p.yearly.toFixed(2)]];
    if (last.t) out.push(["true_hourly_rate_after_commute", last.t.trueHourly.toFixed(2)]);
    out.push([]); out.push(["per_hour", "per_week", "per_month", "per_year"]);
    for (var r = 10; r <= 40; r++) { var x = PT.hourly.fromHourly({ rate: r, hours: last.hours || 40, weeks: last.weeks }); out.push([r.toFixed(2), x.weekly.toFixed(2), x.monthly.toFixed(2), x.yearly.toFixed(2)]); }
    PT.csv("hourly-to-yearly-pay.csv", out);
  };
  calc();
})();
