/* The Penny Table: Unit price comparer. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="unit-price"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>What&rsquo;s on the shelf</h2>\n      <p class=\"hint\">Example: the same coffee in three sizes. Use the price and size from the shelf tag or package.</p>\n      <div class=\"grid-rows\" id=\"items\"></div>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Price check</span><span data-today></span></div>\n      <div class=\"sub\">Cheapest per unit</div>\n      <div class=\"big-date\" id=\"best\">&ndash;</div>\n      <div class=\"sub\" id=\"best-sub\"></div>\n      <div id=\"list\"></div>\n      <div id=\"warn\"></div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print this check (PDF)</button>\n      </div>\n      <p class=\"not-advice\">For education. Check the size on the package; shelf tags sometimes use different units.</p>\n    </div>\n  </aside>\n</div>\n";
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

// Unit price comparer. Runs in the browser only.
// Weight is compared per ounce, liquid per fluid ounce, and count per item.
(function (root) {
  var UNITS = {
    oz: ["weight", 1], lb: ["weight", 16], g: ["weight", 1 / 28.349523125], kg: ["weight", 1000 / 28.349523125],
    floz: ["volume", 1], ml: ["volume", 1 / 29.5735295625], l: ["volume", 1000 / 29.5735295625], qt: ["volume", 32], gal: ["volume", 128],
    count: ["count", 1]
  };
  var BASE = { weight: "oz", volume: "fl oz", count: "item" };
  function compare(items) {
    var rows = (items || []).map(function (it, i) {
      var u = UNITS[it.unit] || UNITS.count, packs = Math.max(1, +it.packs || 1);
      var total = Math.max(0, +it.size || 0) * packs * u[1], price = Math.max(0, +it.price || 0);
      return { i: i, label: it.label, group: u[0], base: BASE[u[0]], total: total, price: price, per: total > 0 && price > 0 ? price / total : null };
    });
    var valid = rows.filter(function (r) { return r.per !== null; });
    var groups = valid.reduce(function (g, r) { g[r.group] = 1; return g; }, {});
    var mixed = Object.keys(groups).length > 1;
    var best = mixed || !valid.length ? null : valid.reduce(function (a, b) { return b.per < a.per ? b : a; });
    // Metric views of the same unit price (Phase B): per 100 g and per kg for weight, per 100 ml and per liter for liquid.
    valid.forEach(function (r) {
      if (r.group === "weight") r.metric = { per100g: r.per * 100 / 28.349523125, perKg: r.per * 1000 / 28.349523125 };
      else if (r.group === "volume") r.metric = { per100ml: r.per * 100 / 29.5735295625, perL: r.per * 1000 / 29.5735295625 };
    });
    valid.forEach(function (r) { r.pctMore = best ? (r.per / best.per - 1) * 100 : null; r.best = best && r.i === best.i; });
    var biggest = valid.length ? valid.reduce(function (a, b) { return b.total > a.total ? b : a; }) : null;
    return { rows: rows, best: best, mixed: mixed, bigNotCheaper: !!(best && biggest && valid.length > 1 && biggest.i !== best.i && biggest.per > best.per * 1.005) };
  }
  root.PT = root.PT || {};
  root.PT.unit = { compare: compare, UNITS: UNITS };
})(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var UNITS = [["oz", "oz"], ["lb", "lb"], ["g", "g"], ["kg", "kg"], ["floz", "fl oz"], ["ml", "ml"], ["l", "liter"], ["qt", "quart"], ["gal", "gallon"], ["count", "items"]];
  var items = [
    { label: "Small bag", price: 8.99, size: 12, unit: "oz", packs: 1 },
    { label: "Big bag", price: 22.49, size: 2, unit: "lb", packs: 1 },
    { label: "Store brand", price: 12.99, size: 24, unit: "oz", packs: 1 }
  ];
  PT.rows($("items"), items, [{ k: "label", label: "Which", type: "text" }, { k: "price", label: "Price $", type: "num" }, { k: "size", label: "Size", type: "num" },
    { k: "unit", label: "Unit", type: "select", options: UNITS }, { k: "packs", label: "How many", type: "num" }],
    { cls: "c6", addLabel: "+ Add another size or brand", onChange: calc, blank: function () { return items.length >= 6 ? null : { label: "Option " + (items.length + 1), price: 0, size: 0, unit: items[0] ? items[0].unit : "oz", packs: 1 }; } });
  function per(v, base) { return (v < 1 ? "$" + v.toFixed(3) : PT.money(v, true)) + " per " + base; }
  function metric(r) {  // the same price in metric, as shelf tags often show it (Phase B)
    if (!r.metric) return "";
    return r.metric.perKg !== undefined ? " · " + per(r.metric.per100g, "100 g") + ", " + per(r.metric.perKg, "kg") : " · " + per(r.metric.per100ml, "100 ml") + ", " + per(r.metric.perL, "liter");
  }
  function calc() {
    var c = PT.unit.compare(items);
    if (c.mixed) { $("best").textContent = "Can\u2019t compare"; $("best-sub").textContent = "Weight, liquid and counts can't be compared with each other."; }
    else if (c.best) { $("best").textContent = c.best.label || "Option " + (c.best.i + 1); $("best-sub").textContent = per(c.best.per, c.best.base); }
    else { $("best").textContent = "–"; $("best-sub").textContent = "Add a price and size."; }
    $("list").innerHTML = c.rows.map(function (r) {
      var name = PT.esc(r.label || "Option " + (r.i + 1));
      if (r.per === null) return '<div class="row"><span>' + name + '</span><span class="num">&ndash;</span></div>';
      return '<div class="row' + (r.best ? " total" : "") + '"><span>' + name + "<br><small>" + per(r.per, r.base) + metric(r) + '</small></span><span class="num' + (r.best ? " good" : "") + '">' +
        (r.best ? "cheapest" : r.pctMore === null ? "" : "+" + r.pctMore.toFixed(0) + "%") + "</span></div>";
    }).join("");
    $("warn").innerHTML = c.bigNotCheaper ? '<div class="warn">The biggest size isn&rsquo;t the cheapest per unit here.</div>' :
      c.mixed ? '<div class="warn">Pick units of the same kind: all weight, all liquid, or all counts.</div>' : "";
  }
  calc();
})();
