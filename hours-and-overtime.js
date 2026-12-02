/* The Penny Table: Hours and overtime calculator. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="hours-and-overtime"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>Your timecard</h2>\n      <p class=\"hint\">Example times are filled in. Leave a day blank if you didn&rsquo;t work. A shift that ends after midnight counts as one shift.</p>\n      <div class=\"seg-wrap\" style=\"margin-top:0\">\n        <p id=\"w-label\" style=\"font-weight:700;margin:0 0 8px\">How long is your timecard?</p>\n        <div class=\"seg\" role=\"group\" aria-labelledby=\"w-label\">\n          <button type=\"button\" data-weeks=\"1\" aria-pressed=\"true\">One week</button>\n          <button type=\"button\" data-weeks=\"2\" aria-pressed=\"false\">Two weeks</button>\n        </div>\n      </div>\n      <div id=\"card\" style=\"margin-top:18px\"></div>\n      <div class=\"fields2\" style=\"margin-top:18px\">\n        <div class=\"fld\"><label for=\"rate\">Pay per hour</label><div class=\"money\"><span>$</span><input id=\"rate\" inputmode=\"decimal\" value=\"20\"></div></div>\n      </div>\n      <p class=\"seg-note\">Overtime here follows the federal rule: at least 1.5 times your regular rate for hours over 40 in a workweek. Each week is counted on its own, even on a two-week timecard.</p>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Hours and pay</span><span data-today></span></div>\n      <div class=\"sub\">Total hours</div>\n      <div class=\"big-date\" id=\"head\">&ndash;</div>\n      <div class=\"sub\" id=\"head-2\"></div>\n      <div id=\"weeks-out\"></div>\n      <div class=\"row total\"><span>Pay before tax</span><span class=\"num good\" id=\"r-pay\"></span></div>\n      <div class=\"note-line\">Federal overtime covers non-exempt workers. Some salaried jobs and some other kinds of work are exempt, so they don&rsquo;t get overtime pay. Some states, such as California, also count overtime by the day. Overtime is 1.5 times your regular rate, which can include some bonuses. Paid time off and holidays usually don&rsquo;t count toward the 40 hours, so enter only the hours you worked. This is not legal advice: check the <a href=\"https://www.dol.gov/agencies/whd/overtime\">U.S. Department of Labor&rsquo;s overtime pages</a> and your <a href=\"https://www.dol.gov/agencies/whd/state/contacts\">state labor office</a>.</div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my timecard (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV</button>\n      </div>\n      <p class=\"not-advice\">For education, not legal or financial advice. Your employer&rsquo;s payroll records are the official ones.</p>\n    </div>\n  </aside>\n</div>\n";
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

// Hours and overtime (timecard). Runs in the browser only.
// Federal rule (U.S. Department of Labor, FLSA): non-exempt workers get at least 1.5 times their regular rate for hours over 40 in a workweek.
// Some states add daily overtime; this does not apply state rules.
(function (root) {
  function mins(t) { if (!t) return null; var p = String(t).split(":"); if (p.length < 2) return null; var h = +p[0], m = +p[1]; return isFinite(h) && isFinite(m) ? h * 60 + m : null; }
  // days: [{in: "HH:MM", out: "HH:MM", breakMin}]. An out time earlier than the in time is read as the next day (an overnight shift).
  function calc(o) {
    var r2 = function (v) { return Math.round(v * 100) / 100; };
    var days = (o.days || []).map(function (d) {
      var a = mins(d.in), b = mins(d.out);
      if (a === null || b === null) return { hours: 0, overnight: false };
      var span = b - a, overnight = span < 0; if (overnight) span += 1440;
      var worked = Math.max(0, span - Math.max(0, +d.breakMin || 0));
      return { hours: r2(worked / 60), overnight: overnight };
    });
    var total = r2(days.reduce(function (s, d) { return s + d.hours; }, 0)), limit = o.otAfter == null ? 40 : +o.otAfter;
    var regular = Math.min(total, limit), ot = r2(Math.max(0, total - limit)), rate = Math.max(0, +o.rate || 0), mult = o.otMult == null ? 1.5 : +o.otMult;
    return { days: days, total: total, regular: r2(regular), overtime: ot, regularPay: r2(regular * rate), overtimePay: r2(ot * rate * mult), pay: r2(regular * rate + ot * rate * mult) };
  }
  root.PT = root.PT || {};
  root.PT.timecard = { calc: calc, mins: mins };
})(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); }, weeks = 1, last = null;
  var DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  var card = [];
  for (var i = 0; i < 14; i++) { var wk = i % 7 < 5; card.push({ in: wk ? "08:00" : "", out: wk ? "17:30" : "", brk: wk ? 30 : 0 }); }
  card[4].out = "18:00";  // the example week runs a little over 40 hours
  function draw() {
    var h = "";
    for (var w = 0; w < weeks; w++) {
      if (weeks > 1) h += '<p class="tc-week">Week ' + (w + 1) + "</p>";
      h += '<div class="tc-row tc-head" aria-hidden="true"><span>Day</span><span>In</span><span>Out</span><span>Break (min)</span><span>Hours</span></div>';
      for (var d = 0; d < 7; d++) {
        var k = w * 7 + d, c = card[k], id = "tc" + k, name = DAYS[d] + (weeks > 1 ? " (week " + (w + 1) + ")" : "");
        h += '<div class="tc-row" data-k="' + k + '"><span class="tc-day">' + DAYS[d] + "</span>" +
          '<input type="time" aria-label="' + name + ' in" data-f="in" value="' + c.in + '">' +
          '<input type="time" aria-label="' + name + ' out" data-f="out" value="' + c.out + '">' +
          '<input inputmode="numeric" aria-label="' + name + ' break in minutes" data-f="brk" value="' + (c.brk || "") + '">' +
          '<span class="num tc-h" id="' + id + '">&ndash;</span></div>';
      }
    }
    $("card").innerHTML = h;
  }
  $("card").addEventListener("input", function (e) {
    var row = e.target.closest(".tc-row"), f = e.target.dataset.f; if (!row || !f) return;
    card[+row.dataset.k][f] = f === "brk" ? PT.num(e.target.value) : e.target.value; calc();
  });
  document.querySelector(".seg").addEventListener("click", function (e) {
    var n = +e.target.dataset.weeks; if (!n) return; weeks = n;
    document.querySelectorAll(".seg button").forEach(function (b) { b.setAttribute("aria-pressed", +b.dataset.weeks === n); });
    draw(); calc();
  });
  $("rate").addEventListener("input", calc);
  function hm(h) { var t = Math.round(h * 60); return Math.floor(t / 60) + "h " + String(t % 60).padStart(2, "0") + "m"; }
  function calc() {
    var rate = PT.num($("rate").value), res = [];
    for (var w = 0; w < weeks; w++) {
      var days = card.slice(w * 7, w * 7 + 7).map(function (c) { return { in: c.in, out: c.out, breakMin: c.brk }; });
      res.push(PT.timecard.calc({ days: days, rate: rate }));
      res[w].days.forEach(function (d, i) { var el = $("tc" + (w * 7 + i)); if (el) el.textContent = d.hours ? d.hours.toFixed(2) + (d.overnight ? "*" : "") : "–"; });
    }
    var tot = { total: 0, regular: 0, overtime: 0, regularPay: 0, overtimePay: 0, pay: 0 };
    res.forEach(function (r) { Object.keys(tot).forEach(function (k) { tot[k] += r[k]; }); });
    last = { res: res, tot: tot, rate: rate };
    $("head").textContent = tot.total.toFixed(2);
    $("head-2").textContent = hm(tot.total) + (tot.overtime ? ", including " + tot.overtime.toFixed(2) + " overtime hours" : ", no overtime");
    $("weeks-out").innerHTML = res.map(function (r, w) {
      var lab = weeks > 1 ? "Week " + (w + 1) + ": " : "";
      return '<div class="row"><span>' + lab + "Regular hours<br><small>" + r.regular.toFixed(2) + " &times; " + PT.money(rate, true) + '</small></span><span class="num">' + PT.money(r.regularPay, true) + "</span></div>" +
        '<div class="row"><span>' + lab + "Overtime hours<br><small>" + r.overtime.toFixed(2) + " &times; " + PT.money(rate * 1.5, true) + '</small></span><span class="num">' + PT.money(r.overtimePay, true) + "</span></div>";
    }).join("") + (res.some(function (r) { return r.days.some(function (d) { return d.overnight; }); }) ? '<p class="seg-note">* An overnight shift, counted on the day it started.</p>' : "");
    $("r-pay").textContent = PT.money(tot.pay, true);
  }
  $("csv").onclick = function () {
    if (!last) return;
    var out = [["week", "day", "in", "out", "break_minutes", "hours"]];
    last.res.forEach(function (r, w) {
      r.days.forEach(function (d, i) { var c = card[w * 7 + i]; out.push([w + 1, DAYS[i], c.in, c.out, c.brk || 0, d.hours.toFixed(2)]); });
      out.push([w + 1, "Regular hours", "", "", "", r.regular.toFixed(2)]); out.push([w + 1, "Overtime hours", "", "", "", r.overtime.toFixed(2)]);
    });
    out.push([]); out.push(["pay_per_hour", last.rate.toFixed(2)]); out.push(["regular_pay", last.tot.regularPay.toFixed(2)]);
    out.push(["overtime_pay", last.tot.overtimePay.toFixed(2)]); out.push(["pay_before_tax", last.tot.pay.toFixed(2)]);
    PT.csv("timecard.csv", out);
  };
  draw(); calc();
})();
