import { money } from "./core.mjs";
export const fields = ["id", "name", "amount", "date", "ref"];
export const names = [
  "Pulse • College festival",
  "North Studio • Invoices",
  "Orbit • Duplicate claims",
];
export function demo(i) {
  let u = [50000, 125000, 75000][i];
  let line = (id, name, ref, amount = u) => ({
    id,
    name,
    ref,
    amount,
    date: "2026-12-10",
  });
  let [a, b, c, d, e, f, g] = [
    "Mira",
    "Kabir",
    "Leela",
    "Dev",
    "Tara",
    "Neel",
    "Ira",
  ].map((n) => (i === 1 ? n + " Studio" : n));
  let E = [
    line("01", a, "007"),
    line("02", b, "008"),
    line("03", c, "009"),
    line("04", d, "009"),
    line("05", e, "", 2 * u),
    line("06", f, "010"),
    line("07", g, "011"),
  ];
  let T = [
    line("B1", b, "008"),
    line("B2", a, "007"),
    line("B3", d, "009"),
    line("B4", e, "", u - 10000),
    line("B5", e, "", u + 10000),
    line("B6", g, "011", u + 5000),
    line("B7", "Guest", "099", 12000),
    line("B8", "Guest", "099", -12000),
  ];
  if (i === 2) T.push(line("B9", a, "007"));
  if (i === 1) T.push(line("B9", f, "010"));
  return { name: names[i], E, T, events: [], demo: i };
}
export function validate(rows, cols, dmy, bank) {
  let ids = new Set(),
    errors = [],
    data = [];
  if (rows.length < 2) throw Error("Include headers and data");
  rows.slice(1).forEach((r, i) => {
    try {
      let [id, name, value, date, ref] = cols.map((j) => r[j] || "");
      if (
        r.length !== rows[0].length ||
        !id ||
        !name ||
        ids.has(id) ||
        r.some((x) => x.length > 100)
      )
        throw Error(
          "Check columns, duplicate ID or missing name (100 chars max)",
        );
      ids.add(id);
      let amount = money(value);
      if (!bank && amount < 0) throw Error("Expected must be positive");
      if (dmy) date = date.split(/[/-]/).reverse().join("-");
      if (
        !/^\d{4}-\d\d-\d\d$/.test(date) ||
        !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date
      )
        throw Error("Invalid date");
      data.push({ id, name, date, amount, ref });
    } catch (e) {
      errors.push("Row " + (i + 2) + " " + e.message);
    }
  });
  if (errors.length)
    throw Error(errors.length + " invalid. " + errors.slice(0, 10).join(" • "));
  return data;
}
