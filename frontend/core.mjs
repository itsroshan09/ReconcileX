export function money(s) {
  s = s.trim().replace(/^₹\s*/, "");
  if (
    !/^-?(?:\d+|\d{1,2}(?:,\d\d)*,\d{3}|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(
      s,
    )
  )
    throw Error("Invalid INR");
  let [n, d = ""] = s.replaceAll(",", "").replace("-", "").split(".");
  let v = Number(n + d.padEnd(2, "0"));
  if (!v || v > 1e11) throw Error("Amount outside range");
  return s.startsWith("-") ? -v : v;
}
export function parse(text) {
  let rows = [],
    r = [],
    s = "",
    q = false,
    end = false;
  text = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") + "\n";
  for (let i = 0; i < text.length; i++) {
    let c = text[i];
    if (q) {
      if (c != '"') s += c;
      else if (text[i + 1] == '"') {
        s += '"';
        i++;
      } else {
        q = false;
        end = true;
      }
    } else if (c == "," || c == "\n") {
      r.push(s.trim());
      s = "";
      end = false;
      if (r.length > 50) throw Error("50 columns maximum");
      if (c == "\n") {
        if (r.some(Boolean)) rows.push(r);
        r = [];
      }
    } else if (end || (c == '"' && s)) throw Error("Unexpected CSV quote");
    else if (c == '"') q = true;
    else s += c;
  }
  if (q || !rows.length || rows.length > 10001)
    throw Error("Check quotes and row count (1–10,000 records)");
  return rows;
}
export const quote = (x) =>
  /^-\d+(?:\.\d+)?$/.test(String(x))
    ? '"' + x + '"'
    : '"' +
      String(x ?? "")
        .replace(/^[\s\x00-\x1f]*[=+@-]/, "'$&")
        .replaceAll('"', '""') +
      '"';
export const sum = (xs) => xs.reduce((v, x) => v + x.amount, 0);
export function index(xs, key) {
  let map = new Map();
  for (let x of xs) {
    let k = x[key];
    if (!k) continue;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(x);
  }
  return map;
}
export function compare(e, t) {
  let days = (Date.parse(t.date) - Date.parse(e.date)) / 86400000;
  let flags = {
    reference: !!e.ref && e.ref === t.ref,
    name: e.name.toLowerCase() === t.name.toLowerCase(),
    amount: e.amount === t.amount,
    date: Math.abs(days) <= 3,
  };
  return {
    days,
    flags,
    score:
      40 * flags.reference +
      20 * flags.name +
      30 * flags.amount +
      10 * flags.date,
  };
}
export function run(E, T, events = [], mode = "Safe") {
  let er = index(E, "ref"),
    tr = index(T, "ref"),
    amount = index(T, "amount");
  let due = new Map(E.map((e) => [e.id, e.amount])),
    used = new Map(),
    reject = new Set();
  let refunds = T.filter((t) => t.amount < 0),
    credits = T.filter((t) => t.amount > 0);
  function allocate(e, t, rule) {
    if (!e || !t || t.amount <= 0 || used.has(t.id) || !due.get(e.id))
      throw Error("Allocation conflict");
    let value = Math.min(due.get(e.id), t.amount);
    due.set(e.id, due.get(e.id) - value);
    used.set(t.id, { e: e.id, amount: value, rule });
  }
  for (let e of E) {
    let list = tr.get(e.ref) || [],
      t = list[0];
    if (mode === "Greedy")
      t = amount.get(e.amount)?.find((x) => !used.has(x.id));
    if (!t || used.has(t.id) || t.amount < 0) continue;
    if (
      mode !== "Safe" ||
      (list.length === 1 &&
        er.get(e.ref).length === 1 &&
        compare(e, t).score === 100)
    )
      allocate(e, t, mode);
  }
  let active = [];
  for (let x of events)
    if (x.op === "Undo") active.pop();
    else active.push(x);
  let em = new Map(E.map((x) => [x.id, x])),
    tm = new Map(T.map((x) => [x.id, x]));
  for (let x of active) {
    if (x.op === "Reject") reject.add(JSON.stringify([x.e, x.t]));
    else allocate(em.get(x.e), tm.get(x.t), x.op);
  }
  let paid = sum([...used.values()]),
    received = sum(credits),
    expected = sum(E);
  return {
    er,
    tr,
    used,
    due,
    credits,
    reject,
    active,
    paid,
    received,
    expected,
    outstanding: expected - paid,
    free: received - paid,
    refund: -sum(refunds),
  };
}
