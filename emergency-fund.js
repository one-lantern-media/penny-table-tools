/* The Penny Table: Emergency fund planner. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="emergency-fund"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>Your essentials each month</h2>\n      <p class=\"hint\">The costs you&rsquo;d still pay if money stopped coming in. Example numbers are filled in.</p>\n      <div class=\"fields2\" id=\"ess\"></div>\n      <div class=\"row total\" style=\"font-family:var(--body)\"><span>Essentials each month</span><span class=\"num\" id=\"ess-total\"></span></div>\n      <div class=\"fields2\" style=\"margin-top:12px\">\n        <div class=\"fld\"><label for=\"saved\">Saved so far</label><div class=\"money\"><span>$</span><input id=\"saved\" inputmode=\"decimal\" value=\"150\"></div></div>\n        <div class=\"fld\"><label for=\"week\">You can save each week</label><div class=\"money\"><span>$</span><input id=\"week\" inputmode=\"decimal\" value=\"25\"></div></div>\n      </div>\n      <p class=\"seg-note\">Even $5 a week counts. $25 a week is about $108 a month.</p>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Your steps</span><span data-today></span></div>\n      <div class=\"sub\">Next step</div>\n      <div class=\"big-date\" id=\"next\">&ndash;</div>\n      <div class=\"sub\" id=\"next-sub\"></div>\n      <div id=\"stages\" style=\"margin-top:8px\"></div>\n      <div class=\"row total\"><span>You have now</span><span class=\"num\" id=\"covered\"></span></div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my plan (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV</button>\n      </div>\n      <p class=\"not-advice\">For education, not financial advice. Dates assume you save the same amount every week.</p>\n    </div>\n  </aside>\n</div>\n";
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

// Emergency fund stages. Runs in the browser only.
// Stage 1: a $500 starter. Stage 2: one month of essentials.
// Stage 3: three months. Stage 4: six months. Based on the person's own essentials.
(function (root) {
  function plan(opts) {
    var essentials = Math.max(0, +opts.essentials || 0);
    var saved = Math.max(0, +opts.saved || 0);
    var perWeek = Math.max(0, +opts.perWeek || 0);
    var starter = +opts.starter || 500;
    var stages = [
      { key: "starter", label: "Starter fund", target: starter },
      { key: "one", label: "1 month of essentials", target: essentials },
      { key: "three", label: "3 months of essentials", target: essentials * 3 },
      { key: "six", label: "6 months of essentials", target: essentials * 6 }
    ].filter(function (s, i) { return i === 0 || s.target > starter; });
    stages.forEach(function (s) {
      var gap = Math.max(0, s.target - saved);
      s.reached = gap <= 0;
      s.weeks = s.reached ? 0 : (perWeek > 0 ? Math.ceil(gap / perWeek - 1e-9) : null);
      s.progress = s.target > 0 ? Math.min(1, saved / s.target) : 1;
    });
    var next = stages.filter(function (s) { return !s.reached; })[0] || null;
    return { stages: stages, next: next, monthsCovered: essentials > 0 ? saved / essentials : 0 };
  }
  root.PT = root.PT || {};
  root.PT.efund = { plan: plan };
})(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); }, last = null;
  var ESS = [["Rent or mortgage", 1100], ["Utilities", 160], ["Food", 450], ["Transportation", 180], ["Insurance", 110], ["Minimum debt payments", 120]];
  $("ess").innerHTML = ESS.map(function (e, i) {
    return '<div class="fld"><label for="e' + i + '">' + e[0] + '</label><div class="money"><span>$</span><input id="e' + i + '" inputmode="decimal" value="' + e[1] + '" data-ess></div></div>';
  }).join("");
  document.querySelector(".inputs").addEventListener("input", calc);
  function essentials() { var t = 0; document.querySelectorAll("[data-ess]").forEach(function (i) { t += PT.num(i.value); }); return t; }
  function when(weeks) { return weeks === null ? "Add a weekly amount to see when" : weeks === 0 ? "done" : PT.dateIn(weeks * 7) + " (" + weeks + (weeks === 1 ? " week)" : " weeks)"); }
  function calc() {
    var ess = essentials(), saved = PT.num($("saved").value), perWeek = PT.num($("week").value);
    $("ess-total").textContent = PT.money(ess);
    var p = PT.efund.plan({ essentials: ess, saved: saved, perWeek: perWeek }); last = { plan: p, saved: saved, perWeek: perWeek };
    if (p.next) { $("next").textContent = p.next.label; $("next-sub").textContent = PT.money(p.next.target) + (p.next.weeks === null ? ". Add a weekly amount to see when." : ", reached " + when(p.next.weeks)); }
    else { $("next").textContent = "All steps reached"; $("next-sub").textContent = "Six months of essentials is set aside."; }
    $("stages").innerHTML = p.stages.map(function (s, i) {
      return '<div class="stage' + (s.reached ? " done" : "") + '"><span class="dot" aria-hidden="true">' + (s.reached ? "&#10003;" : i + 1) + "</span><div><b>" + s.label + ' <span class="num">' + PT.money(s.target) + "</span></b><span>" + (s.reached ? "Reached" : when(s.weeks)) + "</span>" +
        '<div class="bar"><div class="track"><span class="fill" style="width:' + Math.round(s.progress * 100) + '%"></span></div></div></div></div>';
    }).join("");
    $("covered").textContent = ess > 0 ? (Math.round(p.monthsCovered * 10) / 10) + " months of essentials" : "–";
  }
  $("csv").onclick = function () {
    if (!last) return;
    var rows = [["week", "date", "deposit", "total_saved", "step_reached"]], total = last.saved, weeks = 0;
    var targets = last.plan.stages.slice();
    if (last.perWeek > 0) {
      while (targets.some(function (s) { return total < s.target; }) && weeks < 520) {
        weeks++; total += last.perWeek;
        var hit = targets.filter(function (s) { return !s.reached && total >= s.target && total - last.perWeek < s.target; }).map(function (s) { return s.label; }).join("; ");
        rows.push([weeks, PT.dateIn(weeks * 7), last.perWeek.toFixed(2), total.toFixed(2), hit]);
      }
    }
    PT.csv("emergency-fund-plan.csv", rows);
  };
  calc();
})();
