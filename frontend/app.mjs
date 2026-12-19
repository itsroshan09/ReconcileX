import { run, parse, quote, compare, index } from "./core.mjs";
import { fields, names, demo, validate } from "./data.mjs";
const $ = (s) => document.querySelector(s),
  main = $("main");
const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const fmt = (n) =>
  (n < 0 ? "-" : "") +
  "₹" +
  Math.floor(Math.abs(n) / 100).toLocaleString("en-IN") +
  "." +
  String(Math.abs(n) % 100).padStart(2, "0");
const pages = [
  "Overview",
  "New Reconciliation",
  "Review Workspace",
  "Reconciliation Lab",
  "History",
  "Reports",
  "Help",
];
const btn = (label, action, c = "") =>
  '<button class="' +
  c +
  '" data-act="' +
  action +
  '">' +
  esc(label) +
  "</button>";
const opts = (xs) =>
  xs
    .map((x, i) => '<option value="' + i + '">' + esc(x) + "</option>")
    .join("");
const table = (h, rows) =>
  '<div class="scroll"><table><thead><tr>' +
  h.map((x) => "<th>" + esc(x) + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map((r) => "<tr>" + r.map((x) => "<td>" + x + "</td>").join("") + "</tr>")
    .join("") +
  "</tbody></table></div>";
let sessions = [],
  current,
  body,
  R,
  rows,
  metrics,
  focus,
  offset = 0,
  uploads = [],
  reports,
  scenario = 0,
  busy = false;
async function load() {
  sessions = (await (await fetch("/api")).json())
    .map((x) => ({ ...x, body: JSON.parse(x.body) }))
    .sort((a, b) => b.body.time.localeCompare(a.body.time));
  openSession(sessions[0]);
}
function openSession(s) {
  current = s;
  body = s?.body;
  focus = null;
  offset = 0;
  page(0);
}
async function save(next, newSession = false) {
  if (busy) return;
  busy = true;
  try {
    run(next.E, next.T, next.events);
    let x = {
      id: newSession ? crypto.randomUUID() : current.id,
      rev: newSession ? 0 : current.rev,
      body: { ...next, time: new Date().toISOString() },
    };
    let res = await fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(x),
    });
    if (!res.ok)
      throw Error(
        "Save failed (" +
          res.status +
          "). Reload for latest revision. Limit 16 MB.",
      );
    x.rev = await res.json();
    sessions = [x, ...sessions.filter((y) => y.id !== x.id)];
    current = x;
    body = x.body;
    focus = null;
    offset = 0;
    page(newSession ? 0 : 2);
  } finally {
    busy = false;
  }
}
function calculate() {
  let { E, T, events } = body;
  R = run(E, T, events);
  let available = R.credits.filter((t) => !R.used.has(t.id));
  let maps = ["ref", "name", "amount"].map((k) => index(available, k));
  rows = E.map((e) => {
    let left = R.due.get(e.id);
    let dup = R.er.get(e.ref)?.length > 1 || R.tr.get(e.ref)?.length > 1;
    let candidates = left
      ? [
          ...new Set(
            [e.ref, e.name, left].flatMap((v, i) =>
              (maps[i].get(v) || []).slice(0, 16),
            ),
          ),
        ]
          .filter((t) => !R.reject.has(JSON.stringify([e.id, t.id])))
          .sort((a, b) => compare(e, b).score - compare(e, a).score)
      : [];
    let t = candidates.find(
      (t) =>
        t.name.toLowerCase() === e.name.toLowerCase() ||
        (t.ref && t.ref === e.ref),
    );
    let state = !left
      ? "Settled"
      : dup
        ? "Duplicate / ambiguous"
        : !t
          ? "Missing"
          : t.ref && e.ref && t.ref !== e.ref
            ? "Reference conflict"
            : t.amount < left
              ? candidates.some(
                  (u) =>
                    u !== t &&
                    u.name === t.name &&
                    u.amount + t.amount === left,
                )
                ? "Partial / split"
                : "Partial"
              : t.amount > left
                ? "Overpayment"
                : candidates.length > 1
                  ? "Ambiguous"
                  : "Suggested";
    return { x: e, state, candidates, left };
  });
  for (let x of T) {
    let used = R.used.get(x.id);
    if (!used || used.amount < x.amount)
      rows.push({
        x,
        state: x.amount < 0 ? "Refund" : used ? "Excess" : "Unmatched",
        left: x.amount - (used?.amount || 0),
      });
  }
  metrics = {
    Expected: R.expected,
    Received: R.received,
    Confirmed: R.paid,
    Outstanding: R.outstanding,
    Unallocated: R.free,
    Refunded: R.refund,
  };
}
const demos = () =>
  '<select aria-label="Scenario" id="scenario">' +
  opts(names) +
  "</select>" +
  btn("Try the Demo", "demo", "primary");
function page(n) {
  $("nav").innerHTML = pages
    .map((x, i) => btn(x, "go" + i, i === n ? "active" : ""))
    .join("");
  main.innerHTML =
    "<header><div><small>" +
    esc(body?.name || "Local workspace") +
    "</small><h1>" +
    pages[n] +
    "</h1></div>" +
    btn("+ New reconciliation", "go1", "primary") +
    "</header>";
  if (body) calculate();
  if (!body && [0, 2, 5].includes(n))
    main.innerHTML +=
      '<section class="hero"><small>ReconcileX / Offline</small><h1>Which payments still need proof?</h1><p>Compare a registration list with bank credits. Check competing claims before confirming a receipt.</p>' +
      demos() +
      "</section>";
  else [overview, upload, review, lab, historyView, report, help][n]();
}
function overview() {
  let pct = Math.floor((100 * R.paid) / R.expected);
  main.innerHTML +=
    '<section class="hero"><div class="row"><div><small>Confirmed by value</small><b>' +
    pct +
    "% reconciled</b></div>" +
    btn("Review exceptions →", "go2") +
    '</div><progress value="' +
    pct +
    '" max="100"></progress><p>' +
    [...R.used.values()].filter((x) => x.rule === "Safe").length +
    " exact · " +
    rows.filter((r) => r.state === "Suggested").length +
    " suggested · " +
    rows.filter((r) => r.state.includes("mbiguous")).length +
    " ambiguous · " +
    rows.filter((r) => r.state.includes("Duplicate")).length +
    " duplicate claims · " +
    rows.filter((r) => r.state === "Missing").length +
    " missing</p></section>" +
    cards() +
    '<section><div class="row"><h2>Needs attention</h2>' +
    btn("All records", "go2") +
    "</div>" +
    listing(rows.filter((r) => r.left).slice(0, 5)) +
    "</section>" +
    demos();
}
function cards() {
  return (
    '<div class="grid">' +
    Object.entries(metrics)
      .map(
        ([k, v]) =>
          "<section><small>" + k + "</small><b>" + fmt(v) + "</b></section>",
      )
      .join("") +
    "</div>"
  );
}
function listing(list) {
  return list.length
    ? table(
        ["Record", "Payer", "Balance", "Status", ""],
        list.map((r) => [
          esc(r.x.id),
          esc(r.x.name),
          fmt(r.left),
          '<em class="' + (r.left ? "" : "ok") + '">' + r.state + "</em>",
          r.candidates ? btn("Inspect", "view" + rows.indexOf(r)) : "Bank",
        ]),
      )
    : "No records in this view.";
}
function review() {
  main.innerHTML +=
    '<section><input id="search" placeholder="Search ID, name or reference" aria-label="Search"><select aria-label="Status" id="filter">' +
    opts(["All", ...new Set(rows.map((r) => r.state))]) +
    "</select>" +
    btn("Sort by balance", "sort") +
    '<div id="list"></div></section><div id="detail"></div>' +
    btn("Decision history", "go5") +
    (R.active.length ? btn("Undo latest", "undo") : "");
  $("#search").oninput = $("#filter").onchange = () => {
    offset = 0;
    refresh();
  };
  refresh();
  if (focus != null) inspect(focus);
}
function refresh() {
  let term = $("#search").value.toLowerCase(),
    f = $("#filter");
  let list = rows.filter(
    (r) =>
      (!+f.value || r.state === f.selectedOptions[0].text) &&
      [r.x.id, r.x.name, r.x.ref].join(" ").toLowerCase().includes(term),
  );
  if (f.dataset.sort) list.sort((a, b) => b.left - a.left);
  $("#list").innerHTML =
    listing(list.slice(offset, offset + 8)) +
    (offset ? btn("Previous", "prev") : "") +
    " " +
    list.length +
    " records " +
    (list.length > offset + 8 ? btn("Next", "next") : "");
}
function inspect(i) {
  focus = i;
  let { x: e, candidates, left } = rows[i];
  let pool = [
    ...new Set([
      ...candidates,
      ...R.credits.filter(
        (t) => !R.used.has(t.id) && !R.reject.has(JSON.stringify([e.id, t.id])),
      ),
    ]),
  ];
  let matched = body.T.filter((t) => R.used.get(t.id)?.e === e.id);
  let card = (x) =>
    "<article><small>" +
    esc(x.id) +
    " · " +
    esc(x.date) +
    "</small><h2>" +
    esc(x.name) +
    "</h2>" +
    fmt(x.amount) +
    " · Ref " +
    esc(x.ref || "—") +
    "</article>";
  let el = $("#detail");
  el.innerHTML =
    "<section><h2>Claim " +
    esc(e.id) +
    " · " +
    fmt(left) +
    " due</h2>" +
    matched
      .map(
        (t) =>
          card(t) +
          " Applied " +
          fmt(R.used.get(t.id).amount) +
          " · " +
          esc(R.used.get(t.id).rule),
      )
      .join("") +
    (left && pool.length
      ? "<p>" +
        candidates.length +
        ' shortlisted first. Verify ownership before applying funds.</p><select id="pick" aria-label="Receipt">' +
        opts(pool.map((t) => t.id + " · " + t.name + " · " + fmt(t.amount))) +
        '</select><div id="compare"></div><input id="reason" placeholder="Evidence / reason" maxlength="200" aria-label="Reason">' +
        btn("Accept allocation", "Accept", "primary") +
        btn("Reject pair", "Reject")
      : card(e)) +
    "</section>";
  if ($("#pick")) {
    let update = () => {
      let t = pool[+$("#pick").value],
        { days, score, flags } = compare(e, t);
      let rivals = body.E.filter(
        (x) =>
          x !== e &&
          R.due.get(x.id) &&
          (x.amount === t.amount || (x.ref && x.ref === t.ref)),
      );
      $("#compare").innerHTML =
        '<div class="row">' +
        card(e) +
        card(t) +
        "</div><p>Heuristic " +
        score +
        "/100 · " +
        Object.entries(flags)
          .map(([k, v]) => k + (v ? " agrees" : " differs or absent"))
          .join(" · ") +
        "</p>Δ " +
        fmt(t.amount - e.amount) +
        " · " +
        days +
        " days · Competing IDs " +
        esc(
          rivals
            .slice(0, 10)
            .map((x) => x.id)
            .join(", ") || "none",
        ) +
        "<p>Apply " +
        fmt(Math.min(left, t.amount)) +
        ". Excess stays locked. Check proof for any conflict.</p>";
      $("#pick").dataset.id = t.id;
    };
    $("#pick").onchange = update;
    update();
  }
  el.scrollIntoView();
}
function upload() {
  uploads = [];
  main.innerHTML +=
    "<section>" +
    demos() +
    '<p>Each demo opens a fresh copy. Previous decisions remain in History.</p></section><section><h2>Import CSV</h2>UTF-8 with headers · 2 MB and 10,000 records per file. Negative bank entries are refunds.<br><input id="title" placeholder="Session name" maxlength="80" aria-label="Session name">' +
    [0, 1]
      .map(
        (i) =>
          '<section id="drop' +
          i +
          '"><label>Drop or select ' +
          (i ? "bank" : "expected") +
          ' CSV<input type="file" accept=".csv"></label>' +
          btn("Sample CSV", "template" + i) +
          '<div class="preview"></div></section>',
      )
      .join("") +
    btn("Reconcile", "import", "primary") +
    "</section>";
  for (let i of [0, 1]) {
    let box = $("#drop" + i);
    async function read(file) {
      uploads[i] = null;
      let out = box.querySelector(".preview");
      try {
        if (!file || file.size > 2000000)
          throw Error("Choose a CSV under 2 MB");
        let data = parse(
          new TextDecoder("utf8", { fatal: true }).decode(
            await file.arrayBuffer(),
          ),
        );
        uploads[i] = data;
        out.innerHTML =
          "<p>" +
          (data.length - 1) +
          " rows</p>" +
          table(
            data[0],
            data.slice(1, 4).map((r) => r.map(esc)),
          ) +
          fields
            .map(
              (f, j) =>
                "<label>" +
                f +
                "<select>" +
                opts([...data[0], "None"]) +
                "</select></label>",
            )
            .join("") +
          '<label><input type="checkbox">DD/MM/YYYY instead of ISO</label>';
        out.querySelectorAll("select").forEach((s, j) => {
          let k = data[0].findIndex((h) =>
            [
              /^(id|.*[ _]id)$/i,
              /name|payer|customer/i,
              /amount|paid|value/i,
              /date/i,
              /ref|utr/i,
            ][j].test(h),
          );
          s.value = k < 0 ? data[0].length : k;
        });
      } catch (e) {
        out.textContent = e.message;
      }
    }
    box.ondragover = (e) => e.preventDefault();
    box.ondrop = (e) => {
      e.preventDefault();
      read(e.dataTransfer.files[0]);
    };
    box.querySelector("input").onchange = (e) => read(e.target.files[0]);
  }
}
function lab() {
  let { E, T } = demo(scenario);
  let truth = {
    B1: "02",
    B2: "01",
    B3: "04",
    B4: "05",
    B5: "05",
    B6: "07",
    ...(scenario === 1 ? { B9: "06" } : {}),
  };
  main.innerHTML +=
    '<section><small>Labelled synthetic data only</small><h2>When equal amounts mislead</h2><select id="lab" aria-label="Dataset">' +
    opts(names) +
    "</select>" +
    table(
      [
        "Strategy",
        "Correct",
        "False +",
        "Open claims",
        "Precision",
        "Recall",
        "ms",
        "Free",
      ],
      ["Reference", "Greedy", "Safe"].map((mode) => {
        let start = performance.now(),
          x = run(E, T, [], mode),
          ms = performance.now() - start;
        let good = [...x.used].filter(([k, v]) => truth[k] === v.e).length;
        return [
          mode,
          good,
          x.used.size - good,
          [...x.due.values()].filter(Boolean).length,
          x.used.size ? ((100 * good) / x.used.size).toFixed(1) + "%" : "—",
          ((100 * good) / Object.keys(truth).length).toFixed(1) + "%",
          ms.toFixed(3),
          fmt(x.free),
        ];
      }),
    ) +
    "<p>01 and 02 owe the same amount. Greedy gives B1 to 01 because it appears first. The payer and 008 point to 02. Both 03 and 04 claim 009 → B3 needs proof. Safe abstains even though Dev agrees.</p>Recall counts labelled receipt links including instalments. Timings measure one local pass.</section>";
  $("#lab").value = scenario;
  $("#lab").onchange = (e) => {
    scenario = +e.target.value;
    page(3);
  };
}
function historyView() {
  main.innerHTML +=
    "<section>" +
    (sessions
      .map(
        (s, i) =>
          "<p>" +
          btn(s.body.name, "open" + i) +
          " " +
          esc(s.body.time) +
          " · revision " +
          s.rev +
          "</p>",
      )
      .join("") || "Start with a demo or import.") +
    "</section>";
}
function report() {
  let audit = [
    ["Action", "Expected", "Bank", "Reason", "UTC"],
    ...body.events.map((x) => [x.op, x.e, x.t, x.reason, x.time]),
  ];
  reports = {
    Summary: [["Metric", "Paise"], ...Object.entries(metrics)],
    Reconciled: [
      ["Expected", "Bank", "Paise", "Rule"],
      ...[...R.used].map(([k, x]) => [x.e, k, x.amount, x.rule]),
    ],
    Unmatched: [
      ["Bank", "Free paise"],
      ...rows
        .filter((x) => !x.candidates && x.left > 0)
        .map((r) => [r.x.id, r.left]),
    ],
    Exceptions: [
      ["Source", "ID", "Status", "Balance paise"],
      ...rows
        .filter((x) => x.left)
        .map((r) => [
          r.candidates ? "Expected" : "Bank",
          r.x.id,
          r.state,
          r.left,
        ]),
    ],
    Audit: audit,
  };
  main.innerHTML +=
    cards() +
    "<section><h2>Export CSV</h2>" +
    Object.keys(reports)
      .map((k) => btn(k, "csv" + k))
      .join("") +
    btn("Print report", "print") +
    "<h2>Decision history</h2>" +
    table(
      audit[0],
      audit.slice(1).map((r) => r.map(esc)),
    ) +
    table(
      reports.Reconciled[0],
      reports.Reconciled.slice(1).map((r) => r.map(esc)),
    ) +
    "</section>";
}
function download(name, rows) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([rows.map((r) => r.map(quote).join(",")).join("\r\n")], {
      type: "text/csv",
    }),
  );
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function help() {
  main.innerHTML +=
    "<section><h2>Follow the festival money</h2><p>Try the Demo. Inspect 04 in Review Workspace. Both 03 and 04 quote 009. After simulated proof from Dev, choose B3 and enter a reason. Reports now shows less outstanding. Apply B4 and B5 to 05 in two steps. Undo reverses the last human decision.</p><p>Score weights are reference 40, amount 30, name 20 and date within three days 10. Only unique references scoring 100 settle automatically. Shortlist checks up to 16 per reference, exact name and balance. Inspect the selector for other free receipts.</p>Expected less confirmed is outstanding. Received means positive credits. Unallocated includes locked excess. Refunds are separate negative flows and require manual investigation. Local files are unencrypted.</section>";
}
document.onclick = async (ev) => {
  let a = ev.target.dataset.act;
  if (!a || busy) return;
  try {
    let i = Number(a.match(/\d+$/)?.[0]);
    if (a.startsWith("go")) page(i);
    if (a === "demo") await save(demo(+$("#scenario").value), true);
    if (a.startsWith("open")) openSession(sessions[i]);
    if (a.startsWith("view")) {
      focus = i;
      page(2);
    }
    if (a === "sort") {
      $("#filter").dataset.sort = "1";
      refresh();
    }
    if (["prev", "next"].includes(a)) {
      offset += a === "prev" ? -8 : 8;
      refresh();
    }
    if (a === "print") window.print();
    if (a.startsWith("csv")) {
      let k = a.slice(3);
      download(k, [
        ["Session", body.name, current.id, current.rev],
        ...reports[k],
        ...(k === "Summary" ? [] : reports.Summary),
      ]);
    }
    if (a.startsWith("template"))
      download(i ? "bank" : "expected", [
        fields,
        ...demo(0)[i ? "T" : "E"].map((x) =>
          fields.map((k) =>
            k === "amount" ? fmt(x[k]).replace(/[₹,]/g, "") : x[k],
          ),
        ),
      ]);
    if (a === "import") {
      let name = $("#title").value.trim();
      if (!name || !uploads[0] || !uploads[1])
        throw Error("Name the session and preview both files");
      let [E, T] = uploads.map((data, j) => {
        let p = $("#drop" + j + " .preview");
        return validate(
          data,
          [...p.querySelectorAll("select")].map((s) => +s.value),
          p.querySelector("input").checked,
          j,
        );
      });
      await save({ name, E, T, events: [] }, true);
    }
    if (["Accept", "Reject", "undo"].includes(a)) {
      let x =
        a === "undo"
          ? { op: "Undo", reason: "Reverse latest" }
          : {
              op: a,
              e: rows[focus].x.id,
              t: $("#pick").dataset.id,
              reason: $("#reason").value.trim(),
            };
      if (!x.reason) throw Error("Provide evidence or a reason");
      if (confirm(x.op + " and save this decision?"))
        await save({
          ...body,
          events: [...body.events, { ...x, time: new Date().toISOString() }],
        });
    }
  } catch (e) {
    alert(e.message);
  }
};
load().catch(
  () =>
    (main.textContent =
      "Could not open local storage. Use http://127.0.0.1:8080/"),
);
