/* The Penny Table: Subscription audit. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="subscription-audit"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>What you pay for</h2>\n      <p class=\"hint\">Example rows are filled in. Check your bank and card statements for the rest.</p>\n      <div class=\"grid-rows\" id=\"subs\"></div>\n      <p class=\"seg-note\" style=\"margin-top:16px\">Quick add:</p>\n      <div class=\"chips\" id=\"chips\"></div>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Subscriptions</span><span data-today></span></div>\n      <div class=\"sub\">You pay each year</div>\n      <div class=\"big-date\" id=\"yearly\">&ndash;</div>\n      <div class=\"sub\" id=\"count\"></div>\n      <div class=\"row\"><span>Each month</span><span class=\"num\" id=\"monthly\"></span></div>\n      <div class=\"row\"><span>Keeping, per month</span><span class=\"num\" id=\"keep\"></span></div>\n      <div class=\"row total\"><span>Saved per year if you cancel</span><span class=\"num good\" id=\"saved\"></span></div>\n      <div class=\"note-line\" id=\"top\"></div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my cancel list (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV</button>\n      </div>\n      <p class=\"not-advice\">For education, not financial advice. Prices change, so check each one against your statement.</p>\n    </div>\n  </aside>\n</div>\n";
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

// Subscription audit totals. Runs in the browser only.
(function (root) {
  var PER_YEAR = { weekly: 52, monthly: 12, quarterly: 4, yearly: 1 };
  function summarize(items) {
    var out = { monthly: 0, yearly: 0, keepYearly: 0, cancelYearly: 0, count: 0, cancelCount: 0, rows: [] };
    (items || []).forEach(function (it) {
      var price = Math.max(0, +it.price || 0), n = PER_YEAR[it.cycle] || 12, yearly = price * n;
      out.yearly += yearly; out.count++;
      if (it.action === "cancel") { out.cancelYearly += yearly; out.cancelCount++; } else out.keepYearly += yearly;
      out.rows.push({ name: it.name, yearly: yearly, monthly: yearly / 12, action: it.action || "keep" });
    });
    ["yearly", "keepYearly", "cancelYearly"].forEach(function (k) { out[k] = Math.round(out[k] * 100) / 100; });
    out.monthly = Math.round(out.yearly / 12 * 100) / 100;
    out.keepMonthly = Math.round(out.keepYearly / 12 * 100) / 100;
    out.rows.sort(function (a, b) { return b.yearly - a.yearly; });
    return out;
  }
  root.PT = root.PT || {};
  root.PT.subs = { summarize: summarize, PER_YEAR: PER_YEAR };
})(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); }, last = null;
  var CYCLES = [["weekly", "Weekly"], ["monthly", "Monthly"], ["quarterly", "Every 3 months"], ["yearly", "Yearly"]];
  var ACTIONS = [["keep", "Keep"], ["cancel", "Cancel"]];
  var QUICK = ["Video streaming", "Music streaming", "Cloud storage", "Phone app", "Gym", "Meal kit", "News or magazine", "Video games", "Software", "Delivery membership", "Shopping membership", "Dating app", "Box subscription", "Kids&rsquo; app"];
  var items = [
    { name: "Video streaming", price: 17.99, cycle: "monthly", action: "keep" },
    { name: "Second video streaming", price: 11.99, cycle: "monthly", action: "cancel" },
    { name: "Music streaming", price: 11.99, cycle: "monthly", action: "keep" },
    { name: "Cloud storage", price: 2.99, cycle: "monthly", action: "keep" },
    { name: "Gym", price: 34.99, cycle: "monthly", action: "cancel" },
    { name: "Shopping membership", price: 139, cycle: "yearly", action: "keep" }
  ];
  var ed = PT.rows($("subs"), items, [{ k: "name", label: "What", type: "text" }, { k: "price", label: "Price $", type: "num" },
    { k: "cycle", label: "How often", type: "select", options: CYCLES }, { k: "action", label: "Keep?", type: "select", options: ACTIONS }],
    { cls: "c5", addLabel: "+ Add a subscription", onChange: calc, blank: function () { return { name: "New subscription", price: 0, cycle: "monthly", action: "keep" }; } });
  $("chips").innerHTML = QUICK.map(function (q) { return '<button type="button" data-q="' + q + '">+ ' + q + "</button>"; }).join("");
  $("chips").addEventListener("click", function (e) {
    var q = e.target.dataset.q; if (!q) return;
    var t = document.createElement("textarea"); t.innerHTML = q;
    items.push({ name: t.value, price: 0, cycle: "monthly", action: "keep" }); ed.draw(); calc();
    var r = $("subs").lastElementChild; if (r) r.querySelectorAll("input")[1].select();
  });
  function calc() {
    var s = PT.subs.summarize(items); last = s;
    $("yearly").textContent = PT.money(s.yearly);
    $("count").textContent = s.count + (s.count === 1 ? " subscription" : " subscriptions") + (s.cancelCount ? ", " + s.cancelCount + " marked to cancel" : "");
    $("monthly").textContent = PT.money(s.monthly, true);
    $("keep").textContent = PT.money(s.keepMonthly, true);
    $("saved").textContent = PT.money(s.cancelYearly);
    var top = s.rows.slice(0, 3);
    $("top").innerHTML = top.length ? "Costs the most per year: " + top.map(function (r) { return PT.esc(r.name) + " (" + PT.money(r.yearly) + ")"; }).join(", ") + "." : "";
  }
  $("csv").onclick = function () {
    if (!last) return;
    var rows = [["subscription", "price", "how_often", "per_year", "keep_or_cancel"]];
    items.forEach(function (it) { rows.push([it.name, (+it.price || 0).toFixed(2), it.cycle, ((+it.price || 0) * PT.subs.PER_YEAR[it.cycle]).toFixed(2), it.action]); });
    rows.push(["Total per year", "", "", last.yearly.toFixed(2), ""]); rows.push(["Saved per year by cancelling", "", "", last.cancelYearly.toFixed(2), ""]);
    PT.csv("subscriptions.csv", rows);
  };
  calc();
})();
