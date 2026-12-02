/* The Penny Table: Gas cost calculator. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="gas-cost"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>Your drive</h2>\n      <p class=\"hint\">Example numbers are filled in. Type the gas price you see where you fill up.</p>\n      <div class=\"seg-wrap\" style=\"margin-top:0\">\n        <p id=\"m-label\" style=\"font-weight:700;margin:0 0 8px\">What are you pricing?</p>\n        <div class=\"seg\" role=\"group\" aria-labelledby=\"m-label\">\n          <button type=\"button\" data-mode=\"commute\" aria-pressed=\"true\">A regular commute</button>\n          <button type=\"button\" data-mode=\"trip\" aria-pressed=\"false\">One trip</button>\n        </div>\n      </div>\n      <div class=\"fields2\" style=\"margin-top:18px\">\n        <div class=\"fld\"><label for=\"miles\" id=\"miles-l\">Miles each way</label><input id=\"miles\" inputmode=\"decimal\" value=\"15\"></div>\n        <div class=\"fld\"><label for=\"mpg\">Miles per gallon (mpg)</label><input id=\"mpg\" inputmode=\"decimal\" value=\"25\"></div>\n        <div class=\"fld\"><label for=\"price\">Gas price per gallon</label><div class=\"money\"><span>$</span><input id=\"price\" inputmode=\"decimal\" value=\"3.50\"></div></div>\n        <div class=\"fld\" id=\"trips-box\"><label for=\"trips\">Round trips a week</label><input id=\"trips\" inputmode=\"decimal\" value=\"5\"></div>\n        <div class=\"fld\"><label for=\"people\">People sharing the cost, you included</label><input id=\"people\" inputmode=\"numeric\" value=\"1\"></div>\n      </div>\n      <label for=\"round\" class=\"seg-note\" style=\"display:flex;gap:8px;align-items:center;margin-top:14px\"><input type=\"checkbox\" id=\"round\" checked> Count the drive back too (round trip)</label>\n      <p class=\"seg-note\">Not sure of your mpg? It&rsquo;s on the window sticker and at fueleconomy.gov. Real mpg is often a little lower in city traffic.</p>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Gas cost</span><span data-today></span></div>\n      <div class=\"sub\" id=\"head-sub\">Gas per round trip</div>\n      <div class=\"big-date\" id=\"head\">&ndash;</div>\n      <div class=\"sub\" id=\"head-2\"></div>\n      <div id=\"commute-out\">\n        <div class=\"row\"><span>Per week</span><span class=\"num\" id=\"r-week\"></span></div>\n        <div class=\"row\"><span>Per month</span><span class=\"num\" id=\"r-month\"></span></div>\n        <div class=\"row total\"><span>Per year</span><span class=\"num\" id=\"r-year\"></span></div>\n      </div>\n      <div id=\"share-out\"></div>\n      <div class=\"row\"><span id=\"up-l\">If gas goes up 50&cent;</span><span class=\"num short\" id=\"r-up\"></span></div>\n      <div class=\"note-line\" id=\"note\"></div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my gas cost (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV</button>\n      </div>\n      <p class=\"not-advice\">For education, not financial advice. Gas only: parking, tolls, upkeep and insurance aren&rsquo;t counted.</p>\n    </div>\n  </aside>\n</div>\n";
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

// Gas cost. Runs in the browser only. The person types the price per gallon; nothing is looked up.
(function (root) {
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  // miles: one way or one trip; roundTrip doubles it; trips: trips a week (0 for a single trip); people: everyone sharing the cost, driver included.
  function calc(o) {
    var miles = Math.max(0, +o.miles || 0) * (o.roundTrip ? 2 : 1), mpg = Math.max(0, +o.mpg || 0), price = Math.max(0, +o.price || 0);
    var people = Math.max(1, Math.floor(+o.people || 1)), trips = Math.max(0, +o.trips || 0), bump = o.bump == null ? 0.5 : +o.bump;
    var gallons = mpg > 0 ? miles / mpg : 0, trip = gallons * price, week = trip * trips;
    var tripUp = gallons * (price + bump), weekUp = tripUp * trips;
    return { miles: miles, gallons: r2(gallons), trip: r2(trip), week: r2(week), month: r2(week * 52 / 12), year: r2(week * 52),
      perPerson: { trip: r2(trip / people), month: r2(week * 52 / 12 / people), year: r2(week * 52 / people) },
      up: { trip: r2(tripUp), year: r2(weekUp * 52), extraYear: r2((weekUp - week) * 52) } };
  }
  root.PT = root.PT || {};
  root.PT.gas = { calc: calc };
})(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); }, mode = "commute", last = null;
  var m = function (v) { return PT.money(v, true); };
  document.querySelector(".seg").addEventListener("click", function (e) {
    var k = e.target.dataset.mode; if (!k) return; mode = k;
    document.querySelectorAll(".seg button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.mode === k); });
    $("trips-box").hidden = k !== "commute"; $("commute-out").hidden = k !== "commute"; calc();
  });
  document.querySelector(".inputs").addEventListener("input", calc);
  document.querySelector(".inputs").addEventListener("change", calc);
  function calc() {
    var round = $("round").checked, people = Math.max(1, Math.floor(PT.num($("people").value) || 1));
    var r = PT.gas.calc({ miles: PT.num($("miles").value), roundTrip: round, mpg: PT.num($("mpg").value), price: PT.num($("price").value),
                          trips: mode === "commute" ? PT.num($("trips").value) : 0, people: people });
    last = { r: r, round: round, people: people, mode: mode };
    $("miles-l").textContent = round ? "Miles each way" : "Miles for the trip";
    $("trips").previousElementSibling.textContent = round ? "Round trips a week" : "Trips a week";
    $("head-sub").textContent = "Gas " + (mode === "commute" ? (round ? "per round trip" : "per trip") : "for this trip");
    $("head").textContent = m(r.trip);
    $("head-2").textContent = r.miles.toFixed(1).replace(/\.0$/, "") + " miles, about " + r.gallons.toFixed(2) + " gallons";
    $("r-week").textContent = m(r.week); $("r-month").textContent = m(r.month); $("r-year").textContent = m(r.year);
    $("share-out").innerHTML = people > 1 ? '<div class="row"><span>Your share, split ' + people + " ways</span><span class=\"num good\">" + m(r.perPerson.trip) + (mode === "commute" ? " a trip, " + PT.money(r.perPerson.year) + " a year" : "") + "</span></div>" : "";
    $("up-l").textContent = "If gas goes up 50¢ a gallon";
    $("r-up").textContent = mode === "commute" ? "+" + PT.money(r.up.extraYear) + " a year" : m(r.up.trip) + " a trip";
    $("note").innerHTML = mode === "commute" && r.year > 0 ? 'Driving to work costs time and money. The <a href="/page/tools/hourly-to-salary">hourly to salary calculator</a> can take the commute out of your pay and show your true hourly rate.' : "";
  }
  $("csv").onclick = function () {
    if (!last) return;
    var r = last.r, out = [["item", "amount"], ["miles_per_trip", r.miles.toFixed(1)], ["gallons_per_trip", r.gallons.toFixed(2)], ["gas_per_trip", r.trip.toFixed(2)]];
    if (last.mode === "commute") { out.push(["gas_per_week", r.week.toFixed(2)]); out.push(["gas_per_month", r.month.toFixed(2)]); out.push(["gas_per_year", r.year.toFixed(2)]); out.push(["extra_per_year_if_gas_up_50_cents", r.up.extraYear.toFixed(2)]); }
    else out.push(["gas_per_trip_if_up_50_cents", r.up.trip.toFixed(2)]);
    if (last.people > 1) { out.push(["people_sharing", last.people]); out.push(["share_per_trip", r.perPerson.trip.toFixed(2)]); if (last.mode === "commute") out.push(["share_per_year", r.perPerson.year.toFixed(2)]); }
    PT.csv("gas-cost.csv", out);
  };
  calc();
})();
