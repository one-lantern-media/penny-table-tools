/* The Penny Table: Monthly budget planner. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="monthly-budget"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>Money coming in</h2>\n      <p class=\"hint\">Take-home pay (after tax) for everyone in the household who shares the costs, plus benefits, child support and side income. Add each one on its own line. Example numbers are filled in.</p>\n      <div class=\"grid-rows\" id=\"incomes\"></div>\n      <button class=\"add\" type=\"button\" data-add=\"income\">+ Add income (another earner, benefits, side work)</button>\n      <div id=\"groups\"></div>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Your month</span><span data-today></span></div>\n      <div class=\"row\"><span>Coming in</span><span class=\"num\" id=\"r-in\"></span></div>\n      <div class=\"row\"><span>Going out</span><span class=\"num\" id=\"r-out\"></span></div>\n      <div class=\"row total\"><span id=\"r-left-label\">Left over</span><span class=\"num\" id=\"r-left\"></span></div>\n      <div class=\"fld split-pick\"><label for=\"split\">Compare with</label><select id=\"split\"><option value=\"50-30-20\">50/30/20: needs, wants, savings</option><option value=\"70-20-10\">70/20/10: spending, savings, extra debt</option><option value=\"60-40\">60/40: needs, everything else</option><option value=\"own\">My own split</option></select></div>\n      <div class=\"split-own\" id=\"own\" hidden><div class=\"fld\"><label for=\"own-n\">Needs %</label><input id=\"own-n\" inputmode=\"decimal\" value=\"55\"></div><div class=\"fld\"><label for=\"own-w\">Wants %</label><input id=\"own-w\" inputmode=\"decimal\" value=\"25\"></div><div class=\"fld\"><label for=\"own-s\">Savings %</label><input id=\"own-s\" inputmode=\"decimal\" value=\"20\"></div></div>\n      <div class=\"bars\" id=\"bars\"></div>\n      <div class=\"note-line\" id=\"top3\"></div>\n      <div id=\"help\"></div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my budget (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV</button>\n      </div>\n      <p class=\"not-advice\">For education, not financial advice. The split marks are common guides, not rules.</p>\n    </div>\n  </aside>\n</div>\n";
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

// Monthly budget math. Runs in the browser only.
(function (root) {
  var PER_MONTH = { weekly: 52 / 12, biweekly: 26 / 12, semimonthly: 2, monthly: 1, yearly: 1 / 12 };
  function toMonthly(amount, freq) {
    var f = PER_MONTH[freq || "monthly"];
    if (f === undefined) throw new Error("unknown frequency " + freq);
    return (+amount || 0) * f;
  }
  // incomes: [{amount, freq}]; lines: [{name, amount, freq, group: "needs"|"wants"|"savings"}]
  function summarize(incomes, lines) {
    var income = incomes.reduce(function (s, x) { return s + toMonthly(x.amount, x.freq); }, 0);
    var groups = { needs: 0, wants: 0, savings: 0 };
    var rows = lines.map(function (l) {
      var m = toMonthly(l.amount, l.freq);
      var g = groups.hasOwnProperty(l.group) ? l.group : "needs";
      groups[g] += m;
      return { name: l.name, group: g, monthly: m, pct: income > 0 ? m / income * 100 : 0 };
    });
    var spent = groups.needs + groups.wants + groups.savings;
    var pct = function (v) { return income > 0 ? v / income * 100 : 0; };
    var top = rows.filter(function (r) { return r.monthly > 0; })
                  .sort(function (a, b) { return b.monthly - a.monthly; }).slice(0, 3);
    return {
      income: income, spent: spent, left: income - spent,
      groups: groups,
      groupPct: { needs: pct(groups.needs), wants: pct(groups.wants), savings: pct(groups.savings) },
      // The common 50/30/20 guide, shown as a reference point, never a rule.
      guide: { needs: income * 0.5, wants: income * 0.3, savings: income * 0.2 },
      rows: rows, top: top
    };
  }
  // Rules of thumb to compare a month with (Phase B split chooser). Each bucket adds up one or more groups.
  // "cap": a share to stay under (shown red when over). "floor": a share to reach (never red). "share": a reference only.
  // The "savings" group also holds extra payments on debt, so 70/20/10's 20% + 10% is one 30% bucket here.
  var SPLITS = {
    "50-30-20": [{ label: "Needs", groups: ["needs"], pct: 50, kind: "cap" }, { label: "Wants", groups: ["wants"], pct: 30, kind: "cap" }, { label: "Savings", groups: ["savings"], pct: 20, kind: "floor" }],
    "70-20-10": [{ label: "Spending (needs and wants)", groups: ["needs", "wants"], pct: 70, kind: "cap" }, { label: "Savings and extra debt payments", groups: ["savings"], pct: 30, kind: "floor" }],
    "60-40": [{ label: "Needs and fixed bills", groups: ["needs"], pct: 60, kind: "cap" }, { label: "Wants and savings", groups: ["wants", "savings"], pct: 40, kind: "share" }]
  };
  function custom(needs, wants, savings) {
    return [{ label: "Needs", groups: ["needs"], pct: +needs || 0, kind: "cap" }, { label: "Wants", groups: ["wants"], pct: +wants || 0, kind: "cap" }, { label: "Savings", groups: ["savings"], pct: +savings || 0, kind: "floor" }];
  }
  function compareSplit(summary, split) {
    var buckets = typeof split === "string" ? SPLITS[split] : split;
    return buckets.map(function (b) {
      var amt = b.groups.reduce(function (s, g) { return s + (summary.groups[g] || 0); }, 0), p = summary.income > 0 ? amt / summary.income * 100 : 0;
      return { label: b.label, amount: Math.round(amt * 100) / 100, pct: Math.round(p * 10) / 10, target: b.pct, targetAmount: Math.round(summary.income * b.pct) / 100, kind: b.kind,
        over: b.kind === "cap" && p > b.pct + 1e-9, under: b.kind === "floor" && p < b.pct - 1e-9 };
    });
  }
  root.PT = root.PT || {};
  root.PT.budget = { toMonthly: toMonthly, summarize: summarize, PER_MONTH: PER_MONTH, SPLITS: SPLITS, custom: custom, compareSplit: compareSplit,
    splitCheck: function (incomes, lines, split) { return compareSplit(summarize(incomes, lines), split); } };
})(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var FREQ = [["weekly", "Weekly"], ["biweekly", "Every 2 weeks"], ["semimonthly", "Twice a month"], ["monthly", "Monthly"], ["yearly", "Yearly"]];
  var GROUPS = [["needs", "Needs", "Housing, bills, food, getting to work"], ["wants", "Wants", "Things you could cut in a pinch"], ["savings", "Savings", "Money set aside, or extra paid on debt"]];
  var incomes = [{ name: "Paycheck", amount: 1350, freq: "biweekly" }];
  var lines = [
    { name: "Rent or mortgage", amount: 1300, freq: "monthly", group: "needs" },
    { name: "Utilities", amount: 180, freq: "monthly", group: "needs" },
    { name: "Groceries", amount: 140, freq: "weekly", group: "needs" },
    { name: "Gas and transit", amount: 45, freq: "weekly", group: "needs" },
    { name: "Phone and internet", amount: 110, freq: "monthly", group: "needs" },
    { name: "Insurance", amount: 120, freq: "monthly", group: "needs" },
    { name: "Minimum debt payments", amount: 150, freq: "monthly", group: "needs" },
    { name: "Eating out", amount: 25, freq: "weekly", group: "wants" },
    { name: "Subscriptions", amount: 45, freq: "monthly", group: "wants" },
    { name: "Emergency fund", amount: 20, freq: "weekly", group: "savings" }
  ];
  var last = null, uid = 0;
  function freqSelect(val, label) {
    return '<select aria-label="' + label + '" data-k="freq">' + FREQ.map(function (f) { return '<option value="' + f[0] + '"' + (f[0] === val ? " selected" : "") + ">" + f[1] + "</option>"; }).join("") + "</select>";
  }
  function lineHtml(kind, l, i) {
    var id = kind + (uid++), n = PT.esc(l.name);
    var grp = kind === "line" ? '<div><label for="' + id + 'g">Group</label><select id="' + id + 'g" data-k="group">' + GROUPS.map(function (g) { return '<option value="' + g[0] + '"' + (g[0] === l.group ? " selected" : "") + ">" + g[1] + "</option>"; }).join("") + "</select></div>" : "<div></div>";
    return '<div class="line" data-kind="' + kind + '" data-i="' + i + '">' +
      '<div class="nm"><label for="' + id + 'n">What</label><input type="text" id="' + id + 'n" value="' + n + '" data-k="name"></div>' +
      '<div><label for="' + id + 'a">Amount $</label><input id="' + id + 'a" inputmode="decimal" value="' + l.amount + '" data-k="amount"></div>' +
      '<div><label for="' + id + 'f">How often</label>' + freqSelect(l.freq, "How often").replace("<select ", '<select id="' + id + 'f" ') + "</div>" + grp +
      '<button class="rm" type="button" aria-label="Remove ' + n + '" data-rm>&times;</button></div>';
  }
  function draw() {
    $("incomes").innerHTML = incomes.map(function (l, i) { return lineHtml("income", l, i); }).join("");
    $("groups").innerHTML = GROUPS.map(function (g) {
      var rows = lines.map(function (l, i) { return l.group === g[0] ? lineHtml("line", l, i) : ""; }).join("");
      return '<div class="group-head"><span>' + g[1] + "</span><small>" + g[2] + '</small></div><div class="grid-rows">' + rows + '</div><button class="add" type="button" data-add="' + g[0] + '">+ Add to ' + g[1].toLowerCase() + "</button>";
    }).join("");
  }
  document.querySelector(".inputs").addEventListener("input", function (e) {
    var row = e.target.closest(".line"), k = e.target.dataset.k; if (!row || !k) return;
    var arr = row.dataset.kind === "income" ? incomes : lines, item = arr[+row.dataset.i];
    item[k] = k === "amount" ? PT.num(e.target.value) : e.target.value;
    if (k === "group") { draw(); }
    calc();
  });
  document.querySelector(".inputs").addEventListener("click", function (e) {
    var add = e.target.dataset.add;
    if (add) {
      if (add === "income") incomes.push({ name: "Other income", amount: 0, freq: "monthly" });
      else lines.push({ name: "New item", amount: 0, freq: "monthly", group: add });
      draw(); calc();
      var btn = document.querySelector('[data-add="' + add + '"]'), box = btn && btn.previousElementSibling;
      var rows = box ? box.querySelectorAll(".line input[type=text]") : []; if (rows.length) rows[rows.length - 1].select();
      return;
    }
    if (e.target.hasAttribute("data-rm")) {
      var row = e.target.closest(".line"); (row.dataset.kind === "income" ? incomes : lines).splice(+row.dataset.i, 1); draw(); calc();
    }
  });
  function bar(b) {
    var w = Math.min(100, b.pct), over = b.over;
    return '<div class="bar"><div class="lbl"><span>' + b.label + '</span><span class="num">' + PT.money(b.amount) + " · " + Math.round(b.pct) + "%</span></div>" +
      '<div class="track"><span class="fill' + (over ? " over" : "") + '" style="width:' + w + '%"></span>' + (b.target > 0 && b.target < 100 ? '<span class="mark" style="left:' + b.target + '%" title="' + b.target + '% guide"></span>' : "") + "</div></div>";
  }
  var NOTE = { "50-30-20": "Black marks: the 50% and 30% guide, and 20% for savings.", "70-20-10": "Black marks: about 70% for everything you spend, and 30% for savings and extra debt payments (20% + 10%).",
    "60-40": "Black marks: about 60% for needs and fixed bills; the other 40% is shared between wants and savings." };
  function split() {
    var v = $("split").value; $("own").hidden = v !== "own";
    if (v !== "own") return v;
    return PT.budget.custom(PT.num($("own-n").value), PT.num($("own-w").value), PT.num($("own-s").value));
  }
  $("split").addEventListener("change", calc); $("own").addEventListener("input", calc);
  function calc() {
    var s = PT.budget.summarize(incomes, lines); last = s;
    $("r-in").textContent = PT.money(s.income);
    $("r-out").textContent = PT.money(s.spent);
    $("r-left-label").textContent = s.left >= 0 ? "Left over" : "Short by";
    $("r-left").textContent = PT.money(Math.abs(s.left));
    $("r-left").className = "num " + (s.left >= 0 ? "good" : "short");
    $("help").innerHTML = s.left < 0 ? PT.help("cash") : "";
    // Savings is a floor, not a ceiling, so it is never shown red for being "over" (PT.budget.compareSplit).
    var sp = split(), v = $("split").value, cmp = PT.budget.compareSplit(s, sp), own = v === "own" ? sp.reduce(function (a, b) { return a + b.pct; }, 0) : 100;
    $("bars").innerHTML = cmp.map(bar).join("") + '<div class="note-line">' + (v === "own" ? "Black marks: your own split." + (Math.abs(own - 100) > 0.01 ? " Your split adds up to " + own + "%, not 100%." : "") : NOTE[v]) + "</div>";
    last.split = cmp;
    $("top3").innerHTML = s.top.length ? "Biggest three: " + s.top.map(function (t) { return PT.esc(t.name) + " (" + PT.money(t.monthly) + ")"; }).join(", ") + "." : "";
  }
  $("csv").onclick = function () {
    if (!last) return;
    var rows = [["type", "item", "group", "monthly_amount", "percent_of_income"]];
    incomes.forEach(function (l) { rows.push(["income", l.name, "", PT.budget.toMonthly(l.amount, l.freq).toFixed(2), ""]); });
    last.rows.forEach(function (r) { rows.push(["spending", r.name, r.group, r.monthly.toFixed(2), r.pct.toFixed(1)]); });
    rows.push(["total", "Left over (negative = short)", "", last.left.toFixed(2), ""]);
    if (last.split) last.split.forEach(function (b) { rows.push(["split", b.label, "guide " + b.target + "%", b.amount.toFixed(2), b.pct.toFixed(1)]); });
    PT.csv("monthly-budget.csv", rows);
  };
  draw(); calc();
})();
