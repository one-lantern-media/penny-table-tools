/* The Penny Table: Raise calculator. Runs in the browser only; nothing you type is sent or saved. https://thepennytable.com */
(function () {
var host = document.querySelector('[data-tool="raise-calculator"]');
if (!host || host.getAttribute('data-pt-ready')) return;
host.setAttribute('data-pt-ready', '1');
host.classList.add('pt-tool');
host.innerHTML = "<div class=\"layout\">\n  <div>\n    <div class=\"panel inputs\">\n      <h2>Your raise</h2>\n      <p class=\"hint\">Example numbers are filled in. Pay amounts are before tax.</p>\n      <div class=\"seg-wrap\" style=\"margin-top:0\">\n        <p id=\"m-label\" style=\"font-weight:700;margin:0 0 8px\">What do you know?</p>\n        <div class=\"seg\" role=\"group\" aria-labelledby=\"m-label\">\n          <button type=\"button\" data-mode=\"new\" aria-pressed=\"true\">My old and new pay</button>\n          <button type=\"button\" data-mode=\"pct\" aria-pressed=\"false\">The raise as a percent</button>\n        </div>\n      </div>\n      <div class=\"fields2\" style=\"margin-top:18px\">\n        <div class=\"fld\"><label for=\"unit\">Pay is</label><select id=\"unit\"><option value=\"hour\" selected>Per hour</option><option value=\"year\">Per year</option></select></div>\n        <div class=\"fld\" id=\"hours-box\"><label for=\"hours\">Hours a week</label><input id=\"hours\" inputmode=\"decimal\" value=\"40\"></div>\n        <div class=\"fld\"><label for=\"old\">Old pay</label><div class=\"money\"><span>$</span><input id=\"old\" inputmode=\"decimal\" value=\"18\"></div></div>\n        <div class=\"fld\" id=\"new-box\"><label for=\"new\">New pay</label><div class=\"money\"><span>$</span><input id=\"new\" inputmode=\"decimal\" value=\"19.50\"></div></div>\n        <div class=\"fld\" id=\"pct-box\" hidden><label for=\"pct\">Raise</label><div class=\"money\"><span>%</span><input id=\"pct\" inputmode=\"decimal\" value=\"3\"></div></div>\n      </div>\n      <details class=\"how\" style=\"margin-top:20px\">\n        <summary>For the paycheck after tax: how you&rsquo;re paid and taxed</summary>\n        <div class=\"fields2\">\n          <div class=\"fld\"><label for=\"per\">How often you&rsquo;re paid</label><select id=\"per\"><option value=\"52\">Every week</option><option value=\"26\" selected>Every 2 weeks</option><option value=\"24\">Twice a month</option><option value=\"12\">Once a month</option></select></div>\n          <div class=\"fld\"><label for=\"filing\">Filing status on your W-4</label><select id=\"filing\"><option value=\"single\">Single or married filing separately</option><option value=\"mfj\">Married filing jointly</option><option value=\"hoh\">Head of household</option></select></div>\n          <div class=\"fld\"><label for=\"state\">State you work in</label><select id=\"state\"></select></div>\n        </div>\n      </details>\n    </div>\n  </div>\n  <aside class=\"result\" aria-live=\"polite\">\n    <div class=\"receipt\">\n      <div class=\"tag\"><span>Raise check</span><span data-today></span></div>\n      <div class=\"sub\" id=\"head-sub\">Your raise</div>\n      <div class=\"big-date\" id=\"head\">&ndash;</div>\n      <div class=\"sub\" id=\"head-2\"></div>\n      <div class=\"row\"><span>More per hour</span><span class=\"num\" id=\"r-hour\"></span></div>\n      <div class=\"row\"><span>More per year, before tax</span><span class=\"num\" id=\"r-year\"></span></div>\n      <div class=\"row\"><span>More per paycheck, before tax</span><span class=\"num\" id=\"r-check\"></span></div>\n      <div class=\"row total\"><span>More per paycheck, after tax</span><span class=\"num good\" id=\"r-net\"></span></div>\n      <div class=\"row\"><span>More per year, after tax</span><span class=\"num\" id=\"r-net-y\"></span></div>\n      <div class=\"note-line\" id=\"cpi-line\"></div>\n      <div class=\"note-line\">After-tax figures use the same 2026 federal, Social Security, Medicare and state tables as the <a href=\"/page/tools/take-home-pay\">take-home pay calculator</a>, with no pre-tax deductions.</div>\n      <div class=\"actions\">\n        <button class=\"btn\" type=\"button\" data-print>Print my raise (PDF)</button>\n        <button class=\"btn ghost\" type=\"button\" id=\"csv\">Download CSV</button>\n      </div>\n      <p class=\"not-advice\">An estimate for education, not tax or financial advice. Your pay stub has the real figures.</p>\n    </div>\n  </aside>\n</div>\n";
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

// Take-home pay estimate, 2026. Runs in the browser only.
// Federal: IRS Publication 15-T (2026), Worksheet 1A, annual STANDARD withholding schedules (W-4 2020 or later, Step 2 box not checked).
// FICA: IRS Publication 15 (2026): Social Security 6.2% up to $184,500; Medicare 1.45%; Additional Medicare 0.9% over $200,000.
// State: Tax Foundation, "2026 State Income Tax Rates and Brackets" (table as of Jan 1, 2026). An annual-tax estimate spread over the year,
// not each state's own withholding formula. Head of household uses the single figures. Local taxes aren't included.
// California is the exception: EDD "California Withholding Schedules for 2026", Method B (exact calculation, annual-period method),
// edd.ca.gov/siteassets/files/pdf_pub_ctr/26methb.pdf, read 7 Dec 2026. Plus CA SDI: 1.3%, no wage limit (EDD DE 44, 2026).
(function (root) {
  var FED = {
    single: { adj: 8600, rows: [[0, 0, 0], [7500, 0, .10], [19900, 1240, .12], [57900, 5800, .22], [113200, 17966, .24], [209275, 41024, .32], [263725, 58448, .35], [648100, 192979.25, .37]] },
    mfj: { adj: 12900, rows: [[0, 0, 0], [19300, 0, .10], [44100, 2480, .12], [120100, 11600, .22], [230700, 35932, .24], [422850, 82048, .32], [531750, 116896, .35], [788000, 206583.5, .37]] },
    hoh: { adj: 8600, rows: [[0, 0, 0], [15550, 0, .10], [33250, 1770, .12], [83000, 7740, .22], [121250, 16155, .24], [217300, 39207, .32], [271750, 56631, .35], [656150, 191171, .37]] }
  };
  var SS_RATE = .062, SS_BASE = 184500, MED = .0145, ADD_MED = .009, ADD_MED_OVER = 200000;
  function F(rate, s, m) { return { b: { s: [[s || 0, rate]], m: [[m === undefined ? (s || 0) : m, rate]] } }; }
  // b: brackets [[starts above, rate %]] for s (single) and m (married joint); sd: standard deduction [s, m];
  // pe: personal exemption [s, m]; cr: personal credits [s, m]. Rates in percent.
  var STATES = {
    AK: { name: "Alaska", none: 1 }, FL: { name: "Florida", none: 1 }, NV: { name: "Nevada", none: 1 }, NH: { name: "New Hampshire", none: 1 },
    SD: { name: "South Dakota", none: 1 }, TN: { name: "Tennessee", none: 1 }, TX: { name: "Texas", none: 1 }, WY: { name: "Wyoming", none: 1 },
    WA: { name: "Washington", none: 1 },
    AZ: Object.assign(F(2.5), { name: "Arizona", sd: [8350, 16700] }),
    CO: Object.assign(F(4.4), { name: "Colorado", sd: [16100, 32200], wh: "co" }),
    GA: Object.assign(F(5.19), { name: "Georgia", sd: [12000, 24000] }),
    ID: Object.assign(F(5.3, 4811, 9622), { name: "Idaho", sd: [16100, 32200] }),
    IL: Object.assign(F(4.95), { name: "Illinois", pe: [2925, 5850] }),
    IN: Object.assign(F(2.95), { name: "Indiana", pe: [1000, 2000], local: 1 }),
    IA: Object.assign(F(3.8), { name: "Iowa", sd: [16100, 32200], cr: [40, 80] }),
    KY: Object.assign(F(3.5), { name: "Kentucky", sd: [3360, 3360], local: 1 }),
    LA: Object.assign(F(3.0), { name: "Louisiana", sd: [12875, 25750] }),
    MI: Object.assign(F(4.25), { name: "Michigan", pe: [5900, 11800], local: 1 }),
    MS: Object.assign(F(4.0, 10000, 10000), { name: "Mississippi", sd: [2300, 4600], pe: [6000, 12000] }),
    NC: Object.assign(F(3.99), { name: "North Carolina", sd: [12750, 25500] }),
    OH: Object.assign(F(2.75, 26050, 26050), { name: "Ohio", pe: [2400, 4800], local: 1 }),
    PA: Object.assign(F(3.07), { name: "Pennsylvania", local: 1 }),
    UT: Object.assign(F(4.5), { name: "Utah", cr: [966, 1932] }),
    AL: { name: "Alabama", b: { s: [[0, 2], [500, 4], [3000, 5]], m: [[0, 2], [1000, 4], [6000, 5]] }, sd: [3000, 8500], pe: [1500, 3000], local: 1 },
    AR: { name: "Arkansas", b: { s: [[0, 2], [4600, 3.9]], m: [[0, 2], [4600, 3.9]] }, sd: [2470, 4940], cr: [29, 58] },
    CA: { name: "California", wh: "ca", b: { s: [[0, 1], [11079, 2], [26264, 4], [41452, 6], [57542, 8], [72724, 9.3], [371479, 10.3], [445771, 11.3], [742953, 12.3], [1000000, 13.3]], m: [[0, 1], [22158, 2], [52528, 4], [82904, 6], [115084, 8], [145448, 9.3], [742958, 10.3], [891542, 11.3], [1000000, 12.3], [1485906, 13.3]] }, sd: [5540, 11080], cr: [153, 306] },
    CT: { name: "Connecticut", b: { s: [[0, 2], [10000, 4.5], [50000, 5.5], [100000, 6], [200000, 6.5], [250000, 6.9], [500000, 6.99]], m: [[0, 2], [20000, 4.5], [100000, 5.5], [200000, 6], [400000, 6.5], [500000, 6.9], [1000000, 6.99]] }, pe: [15000, 24000] },
    DE: { name: "Delaware", b: { s: [[2000, 2.2], [5000, 3.9], [10000, 4.8], [20000, 5.2], [25000, 5.55], [60000, 6.6]], m: [[2000, 2.2], [5000, 3.9], [10000, 4.8], [20000, 5.2], [25000, 5.55], [60000, 6.6]] }, sd: [3250, 6500], cr: [110, 220], local: 1 },
    HI: { name: "Hawaii", b: { s: [[0, 1.4], [9600, 3.2], [14400, 5.5], [19200, 6.4], [24000, 6.8], [36000, 7.2], [48000, 7.6], [125000, 7.9], [175000, 8.25], [225000, 9], [275000, 10], [325000, 11]], m: [[0, 1.4], [19200, 3.2], [28800, 5.5], [38400, 6.4], [48000, 6.8], [72000, 7.2], [96000, 7.6], [250000, 7.9], [350000, 8.25], [450000, 9], [550000, 10], [650000, 11]] }, sd: [4400, 8800], pe: [1144, 2288] },
    KS: { name: "Kansas", b: { s: [[0, 5.2], [23000, 5.58]], m: [[0, 5.2], [46000, 5.58]] }, sd: [3605, 8240], pe: [9160, 18320] },
    ME: { name: "Maine", b: { s: [[0, 5.8], [27399, 6.75], [64849, 7.15]], m: [[0, 5.8], [54849, 6.75], [129749, 7.15]] }, sd: [8350, 16700], pe: [5300, 10600] },
    MD: { name: "Maryland", b: { s: [[0, 2], [1000, 3], [2000, 4], [3000, 4.75], [100000, 5], [125000, 5.25], [150000, 5.5], [250000, 5.75], [500000, 6.25], [1000000, 6.5]], m: [[0, 2], [1000, 3], [2000, 4], [3000, 4.75], [150000, 5], [175000, 5.25], [225000, 5.5], [300000, 5.75], [600000, 6.25], [1200000, 6.5]] }, sd: [3350, 6700], pe: [3200, 6400], local: 1 },
    MA: { name: "Massachusetts", b: { s: [[0, 5], [1083150, 9]], m: [[0, 5], [1083150, 9]] }, pe: [4400, 8800] },
    MN: { name: "Minnesota", b: { s: [[0, 5.35], [33310, 6.8], [109430, 7.85], [203150, 9.85]], m: [[0, 5.35], [48700, 6.8], [193480, 7.85], [337930, 9.85]] }, sd: [15300, 30600] },
    MO: { name: "Missouri", b: { s: [[1348, 2], [2696, 2.5], [4044, 3], [5392, 3.5], [6740, 4], [8088, 4.5], [9436, 4.7]], m: [[1348, 2], [2696, 2.5], [4044, 3], [5392, 3.5], [6740, 4], [8088, 4.5], [9436, 4.7]] }, sd: [16100, 32200], local: 1 },
    MT: { name: "Montana", b: { s: [[0, 4.7], [47500, 5.65]], m: [[0, 4.7], [95000, 5.65]] }, sd: [16100, 32200] },
    NE: { name: "Nebraska", b: { s: [[0, 2.46], [4130, 3.51], [24760, 4.55]], m: [[0, 2.46], [8250, 3.51], [49530, 4.55]] }, sd: [8850, 17700], cr: [176, 352] },
    NJ: { name: "New Jersey", b: { s: [[0, 1.4], [20000, 1.75], [35000, 3.5], [40000, 5.53], [75000, 6.37], [500000, 8.97], [1000000, 10.75]], m: [[0, 1.4], [20000, 1.75], [50000, 2.45], [70000, 3.5], [80000, 5.53], [150000, 6.37], [500000, 8.97], [1000000, 10.75]] }, pe: [1000, 2000] },
    NM: { name: "New Mexico", b: { s: [[0, 1.5], [5500, 3.2], [16500, 4.3], [33500, 4.7], [66500, 4.9], [210000, 5.9]], m: [[0, 1.5], [8000, 3.2], [25000, 4.3], [50000, 4.7], [100000, 4.9], [315000, 5.9]] }, sd: [16100, 32200] },
    NY: { name: "New York", b: { s: [[0, 3.9], [8500, 4.4], [11700, 5.15], [13900, 5.4], [80650, 5.9], [215400, 6.85], [1077550, 9.65], [5000000, 10.3], [25000000, 10.9]], m: [[0, 3.9], [17150, 4.4], [23600, 5.15], [27900, 5.4], [161550, 5.9], [323200, 6.85], [2155350, 9.65], [5000000, 10.3], [25000000, 10.9]] }, sd: [8000, 16050], local: 1 },
    ND: { name: "North Dakota", b: { s: [[48475, 1.95], [244825, 2.5]], m: [[80975, 1.95], [298075, 2.5]] }, sd: [16100, 32200] },
    OK: { name: "Oklahoma", b: { s: [[3750, 2.5], [4900, 3.5], [7200, 4.5]], m: [[7500, 2.5], [9800, 3.5], [14400, 4.5]] }, sd: [6350, 12700], pe: [1000, 2000] },
    OR: { name: "Oregon", b: { s: [[0, 4.75], [4550, 6.75], [11400, 8.75], [125000, 9.9]], m: [[0, 4.75], [9100, 6.75], [22800, 8.75], [250000, 9.9]] }, sd: [2910, 5820], cr: [256, 512], local: 1 },
    RI: { name: "Rhode Island", b: { s: [[0, 3.75], [82050, 4.75], [186450, 5.99]], m: [[0, 3.75], [82050, 4.75], [186450, 5.99]] }, sd: [11200, 22400], pe: [5250, 10500] },
    SC: { name: "South Carolina", b: { s: [[0, 0], [3640, 3], [18230, 6]], m: [[0, 0], [3640, 3], [18230, 6]] }, sd: [8350, 16700] },
    VT: { name: "Vermont", b: { s: [[0, 3.35], [49400, 6.6], [119700, 7.6], [249700, 8.75]], m: [[0, 3.35], [82500, 6.6], [199450, 7.6], [304000, 8.75]] }, sd: [7650, 15300], pe: [5300, 10600] },
    VA: { name: "Virginia", b: { s: [[0, 2], [3000, 3], [5000, 5], [17000, 5.75]], m: [[0, 2], [3000, 3], [5000, 5], [17000, 5.75]] }, sd: [8750, 17500], pe: [930, 1860] },
    WV: { name: "West Virginia", b: { s: [[0, 2.22], [10000, 2.96], [25000, 3.33], [40000, 4.44], [60000, 4.82]], m: [[0, 2.22], [10000, 2.96], [25000, 3.33], [40000, 4.44], [60000, 4.82]] }, pe: [2000, 4000] },
    WI: { name: "Wisconsin", b: { s: [[0, 3.5], [15110, 4.4], [51950, 5.3], [332720, 7.65]], m: [[0, 3.5], [20150, 4.4], [69260, 5.3], [443630, 7.65]] }, sd: [13960, 25840], pe: [700, 1400] },
    DC: { name: "District of Columbia", b: { s: [[0, 4], [10000, 6], [40000, 6.5], [60000, 8.5], [250000, 9.25], [500000, 9.75], [1000000, 10.75]], m: [[0, 4], [10000, 6], [40000, 6.5], [60000, 8.5], [250000, 9.25], [500000, 9.75], [1000000, 10.75]] }, sd: [16100, 32200] }
  };
  function federalAnnual(adjusted, filing) {
    var t = FED[filing] || FED.single, r = t.rows[0];
    for (var i = 0; i < t.rows.length; i++) if (adjusted >= t.rows[i][0]) r = t.rows[i];
    return r[1] + r[2] * (adjusted - r[0]);
  }
  function bracketTax(income, rows) {
    var tax = 0;
    for (var i = 0; i < rows.length; i++) {
      var lo = rows[i][0], hi = i + 1 < rows.length ? rows[i + 1][0] : Infinity;
      if (income > lo) tax += (Math.min(income, hi) - lo) * rows[i][1] / 100;
    }
    return tax;
  }
  function stateAnnual(code, wages, filing) {
    var s = STATES[code];
    if (!s || s.none) return { tax: 0, taxable: 0 };
    var k = filing === "mfj" ? 1 : 0;
    var taxable = Math.max(0, wages - (s.sd ? s.sd[k] : 0) - (s.pe ? s.pe[k] : 0));
    var tax = Math.max(0, bracketTax(taxable, s.b[filing === "mfj" ? "m" : "s"]) - (s.cr ? s.cr[k] : 0));
    return { tax: tax, taxable: taxable };
  }
  // CA EDD 2026 Method B. Tables 5-7 (annual): [over, rate, plus]. Table 1 low-income limits per period: [single or married 0-1, married 2+ or HOH].
  var CA = {
    low: { 52: [363, 727], 26: [727, 1454], 24: [787, 1575], 12: [1575, 3149] }, sd: [5706, 11412], allow: 168.30, sdi: .013,
    t: {
      s: [[0, .011, 0], [11079, .022, 121.87], [26264, .044, 455.94], [41452, .066, 1124.21], [57542, .088, 2186.15], [72724, .1023, 3522.17], [371479, .1133, 34084.81], [445771, .1243, 42502.09], [742953, .1353, 79441.81], [1000000, .1463, 114220.27]],
      m: [[0, .011, 0], [22158, .022, 243.74], [52528, .044, 911.88], [82904, .066, 2248.42], [115084, .088, 4372.30], [145448, .1023, 7044.33], [742958, .1133, 68169.60], [891542, .1243, 85004.17], [1000000, .1353, 98485.50], [1485906, .1463, 164228.58]],
      h: [[0, .011, 0], [22173, .022, 243.90], [52530, .044, 911.75], [67716, .066, 1579.93], [83805, .088, 2641.80], [98990, .1023, 3978.08], [505208, .1133, 45534.18], [606251, .1243, 56982.35], [1000000, .1353, 105925.35], [1010417, .1463, 107334.77]]
    }
  };
  // Per-paycheck CA withholding. Allowances default to 1 (2 if married filing jointly), as on a DE 4 left at its usual count.
  function caWithhold(wages, n, filing, allowances) {
    var al = allowances === undefined || allowances === "" ? (filing === "mfj" ? 2 : 1) : Math.max(0, Math.floor(+allowances || 0));
    var high = filing === "hoh" || (filing === "mfj" && al >= 2), low = CA.low[n] || [CA.low[26][0] * 26 / n, CA.low[26][1] * 26 / n];
    if (wages <= low[high ? 1 : 0]) return 0;
    var x = Math.max(0, wages * n - CA.sd[high ? 1 : 0]), rows = CA.t[filing === "hoh" ? "h" : filing === "mfj" ? "m" : "s"], r = rows[0];
    for (var i = 0; i < rows.length; i++) if (x > rows[i][0]) r = rows[i];
    return Math.max(0, r[2] + r[1] * (x - r[0]) - al * CA.allow) / n;
  }
  // CO DR 1098 (2026 Colorado Withholding Worksheet for Employers, Nov 2025 calculator): (annual wages - allowance) x 4.4% / periods.
  // Allowance with no DR 0004: $11,000 married filing jointly, $5,500 otherwise. FAMLI: employers may deduct up to 0.44% of wages
  // (half the 0.88% 2026 premium), on wages up to the Social Security wage base.
  var CO = { allow: [5500, 11000], rate: .044, famli: .0044 };
  function coWithhold(wagesY, n, filing) { return Math.max(0, wagesY - CO.allow[filing === "mfj" ? 1 : 0]) * CO.rate / n; }
  function estimate(o) {
    var n = +o.perYear || 26, gross = Math.max(0, +o.gross || 0), filing = FED[o.filing] ? o.filing : "single";
    var retire = Math.max(0, +o.retire || 0), health = Math.max(0, +o.health || 0);
    var ficaWagesY = Math.max(0, gross - health) * n;
    var incomeWagesY = Math.max(0, gross - health - retire) * n;
    var adjusted = Math.max(0, incomeWagesY - FED[filing].adj);
    var fedY = Math.max(0, federalAnnual(adjusted, filing) - Math.max(0, +o.credits || 0));
    var fed = fedY / n + Math.max(0, +o.extra || 0);
    var ss = Math.min(ficaWagesY, SS_BASE) * SS_RATE / n;
    var med = (ficaWagesY * MED + Math.max(0, ficaWagesY - ADD_MED_OVER) * ADD_MED) / n;
    var st = stateAnnual(o.state, incomeWagesY, filing), state = st.tax / n, sdi = 0;
    if (STATES[o.state] && STATES[o.state].wh === "ca") {
      state = caWithhold(incomeWagesY / n, n, filing, o.allowances); st = { tax: state * n };
      sdi = (ficaWagesY / n) * CA.sdi;
    }
    var famli = 0;
    if (STATES[o.state] && STATES[o.state].wh === "co") {
      state = coWithhold(incomeWagesY, n, filing); st = { tax: state * n };
      famli = Math.min(ficaWagesY, SS_BASE) * CO.famli / n;
    }
    var r2 = function (v) { return Math.round(v * 100) / 100; };
    var net = gross - retire - health - fed - ss - med - state - sdi - famli;
    return {
      gross: r2(gross), retire: r2(retire), health: r2(health), federal: r2(fed), socialSecurity: r2(ss), medicare: r2(med), state: r2(state), sdi: r2(sdi), famli: r2(famli),
      net: r2(net), netYearly: r2(net * n), grossYearly: r2(gross * n), federalYearly: r2(fedY), stateYearly: r2(st.tax),
      adjustedAnnual: r2(adjusted), local: !!(STATES[o.state] && STATES[o.state].local), noStateTax: !!(STATES[o.state] && STATES[o.state].none), withholding: !!(STATES[o.state] && STATES[o.state].wh)
    };
  }
  root.PT = root.PT || {};
  root.PT.paycheck = { estimate: estimate, federalAnnual: federalAnnual, stateAnnual: stateAnnual, caWithhold: caWithhold, CA: CA, coWithhold: coWithhold, CO: CO, STATES: STATES, FED: FED };
})(typeof window !== "undefined" ? window : globalThis);

// Raise calculator. Runs in the browser only. Uses PT.paycheck (take-home pay's 2026 tables) for the per-check difference.
(function (root) {
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  function pct(oldPay, newPay) { oldPay = +oldPay || 0; return oldPay > 0 ? r2(((+newPay || 0) / oldPay - 1) * 100) : null; }
  function newFromPct(oldPay, p) { return r2((+oldPay || 0) * (1 + (+p || 0) / 100)); }
  // Take-home difference per paycheck: the same W-4 and state, before and after.
  function perCheck(o) {
    var base = { perYear: o.perYear || 26, filing: o.filing || "single", state: o.state || "TX" };
    var a = root.PT.paycheck.estimate(Object.assign({}, base, { gross: o.oldGross })), b = root.PT.paycheck.estimate(Object.assign({}, base, { gross: o.newGross }));
    return { oldNet: a.net, newNet: b.net, netDiff: r2(b.net - a.net), grossDiff: r2(b.gross - a.gross), yearlyNetDiff: r2((b.net - a.net) * base.perYear) };
  }
  // Compared with the average rise in prices (CPI-U, 12 months). CPI-U is an average, so this never says a raise "keeps up" for any one person.
  function vsPrices(raisePct, cpiPct) {
    if (raisePct === null || cpiPct == null) return null;
    var gap = r2(raisePct - cpiPct);
    return { gap: gap, above: gap > 0.05, below: gap < -0.05 };
  }
  root.PT = root.PT || {};
  root.PT.raise = { pct: pct, newFromPct: newFromPct, perCheck: perCheck, vsPrices: vsPrices };
})(typeof window !== "undefined" ? window : globalThis);

// Generated by data/fetch_cpi.py. Do not edit by hand.
(function (root) { root.PT = root.PT || {}; root.PT.CPI = {
"month": "September 2026",
"vs": "September 2025",
"source": "U.S. Bureau of Labor Statistics, CPI-U, not seasonally adjusted (api.bls.gov)",
"rows": [
{
"id": "CUUR0000SA0",
"label": "All items (official CPI)",
"change": 3.7
},
{
"id": "CUUR0000SAF11",
"label": "Groceries (food at home)",
"change": 1.8
},
{
"id": "CUUR0000SEFV",
"label": "Eating out",
"change": 3.5
},
{
"id": "CUUR0000SEHA",
"label": "Rent",
"change": 2.8
},
{
"id": "CUUR0000SEHF01",
"label": "Electricity",
"change": 4.4
},
{
"id": "CUUR0000SEHF02",
"label": "Gas utility (piped)",
"change": 5.0
},
{
"id": "CUUR0000SEHG",
"label": "Water, sewer and trash",
"change": 4.8
},
{
"id": "CUUR0000SETB01",
"label": "Gasoline",
"change": 34.2
},
{
"id": "CUUR0000SETE",
"label": "Car insurance",
"change": -5.0
},
{
"id": "CUUR0000SETA01",
"label": "New cars and trucks",
"change": 0.6
},
{
"id": "CUUR0000SETA02",
"label": "Used cars and trucks",
"change": -1.5
},
{
"id": "CUUR0000SETG",
"label": "Public transportation",
"change": 15.6
},
{
"id": "CUUR0000SAM",
"label": "Medical care",
"change": 1.5
},
{
"id": "CUUR0000SEEB03",
"label": "Child care and preschool",
"change": 3.1
},
{
"id": "CUUR0000SAA",
"label": "Clothing",
"change": 3.4
},
{
"id": "CUUR0000SAH3",
"label": "Household furnishings and supplies",
"change": 1.6
},
{
"id": "CUUR0000SAG1",
"label": "Personal care",
"change": 3.7
},
{
"id": "CUUR0000SAR",
"label": "Recreation",
"change": 2.8
},
{
"id": "CUUR0000SAE",
"label": "Education and communication",
"change": 2.3
}
]
}; })(typeof window !== "undefined" ? window : globalThis);

PT.bindPrint(); document.querySelectorAll('.pt-tool [data-today]').forEach(function (e) { e.textContent = PT.today(); });
(function () {
  var $ = function (id) { return document.getElementById(id); }, mode = "new", last = null;
  var m = function (v) { return PT.money(v, true); };
  var S = PT.paycheck.STATES, codes = Object.keys(S).sort(function (a, b) { return S[a].name < S[b].name ? -1 : 1; });
  $("state").innerHTML = codes.map(function (c) { return '<option value="' + c + '"' + (c === "TX" ? " selected" : "") + ">" + S[c].name + "</option>"; }).join("");
  var CPI = PT.CPI && PT.CPI.rows && PT.CPI.rows[0];
  document.querySelector(".seg").addEventListener("click", function (e) {
    var k = e.target.dataset.mode; if (!k) return; mode = k;
    document.querySelectorAll(".seg button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.mode === k); });
    $("new-box").hidden = k !== "new"; $("pct-box").hidden = k !== "pct"; calc();
  });
  document.querySelector(".inputs").addEventListener("input", calc);
  document.querySelector(".inputs").addEventListener("change", calc);
  function calc() {
    var hourly = $("unit").value === "hour", hours = PT.num($("hours").value), per = +$("per").value;
    var oldPay = PT.num($("old").value), newPay = mode === "new" ? PT.num($("new").value) : PT.raise.newFromPct(oldPay, PT.num($("pct").value));
    var p = mode === "new" ? PT.raise.pct(oldPay, newPay) : PT.num($("pct").value);
    var yearly = function (v) { return hourly ? v * hours * 52 : v; };
    var oldY = yearly(oldPay), newY = yearly(newPay);
    var c = PT.raise.perCheck({ oldGross: oldY / per, newGross: newY / per, perYear: per, filing: $("filing").value, state: $("state").value });
    last = { hourly: hourly, hours: hours, oldPay: oldPay, newPay: newPay, p: p, oldY: oldY, newY: newY, c: c, per: per };
    $("head-sub").textContent = mode === "new" ? "Your raise" : "Your new pay";
    $("head").textContent = p === null ? "–" : mode === "new" ? p.toFixed(2) + "%" : (hourly ? m(newPay) : PT.money(newPay));
    $("head-2").textContent = mode === "new" ? (hourly ? m(oldPay) + " to " + m(newPay) + " an hour" : PT.money(oldPay) + " to " + PT.money(newPay) + " a year")
                                             : (hourly ? "an hour, up " : "a year, up ") + (+p).toFixed(2) + "% from " + (hourly ? m(oldPay) : PT.money(oldPay));
    $("r-hour").textContent = hourly ? m(newPay - oldPay) : hours > 0 ? m((newY - oldY) / (hours * 52)) : "–";
    $("r-year").textContent = m(newY - oldY); $("r-check").textContent = m(c.grossDiff); $("r-net").textContent = m(c.netDiff); $("r-net-y").textContent = m(c.yearlyNetDiff);
    var v = CPI ? PT.raise.vsPrices(p, CPI.change) : null;
    $("cpi-line").innerHTML = !v ? "" : "Compared with the average rise in prices (CPI-U, up " + CPI.change.toFixed(1) + "% from " + PT.CPI.vs + " to " + PT.CPI.month + "), your raise is " +
      (v.above ? Math.abs(v.gap).toFixed(1) + " points above it." : v.below ? Math.abs(v.gap).toFixed(1) + " points below it." : "about the same as that average.") +
      ' CPI-U is a national average, so your own prices may rise faster or slower. Try the <a href="/page/tools/personal-inflation">personal inflation calculator</a> with your own costs.';
  }
  $("csv").onclick = function () {
    if (!last) return;
    var L = last, u = L.hourly ? "per_hour" : "per_year";
    var out = [["item", "amount"], ["old_pay_" + u, L.oldPay.toFixed(2)], ["new_pay_" + u, L.newPay.toFixed(2)], ["raise_percent", L.p === null ? "" : (+L.p).toFixed(2)],
      ["old_pay_per_year_before_tax", L.oldY.toFixed(2)], ["new_pay_per_year_before_tax", L.newY.toFixed(2)], ["paychecks_a_year", L.per],
      ["old_take_home_per_paycheck", L.c.oldNet.toFixed(2)], ["new_take_home_per_paycheck", L.c.newNet.toFixed(2)], ["more_per_paycheck_after_tax", L.c.netDiff.toFixed(2)],
      ["more_per_year_after_tax", L.c.yearlyNetDiff.toFixed(2)]];
    if (CPI) out.push(["cpi_u_12_month_change_" + PT.CPI.month.replace(" ", "_").toLowerCase(), CPI.change.toFixed(1)]);
    PT.csv("raise.csv", out);
  };
  calc();
})();
