import test from "node:test";
import assert from "node:assert/strict";
import { parse, quote, run } from "./core.mjs";
import { demo, validate, fields } from "./data.mjs";
test("refund template round trip and formula guard", () => {
  const bank = demo(0).T;
  const rows = [
    fields,
    ...bank.map((x) =>
      fields.map((k) => (k === "amount" ? String(x.amount / 100) : x[k])),
    ),
  ];
  assert.deepEqual(
    validate(
      parse(rows.map((r) => r.map(quote).join(",")).join("\n")),
      [0, 1, 2, 3, 4],
      false,
      true,
    ),
    bank,
  );
  assert.ok(quote("-2+3").includes("'"));
});
test("bad dates, duplicates and empty", () => {
  let r = ["01", "A", "5", "2026-02-29", "009"];
  const read = (rs) => validate(rs, [0, 1, 2, 3, 4], false, false);
  assert.throws(() => read([fields, r]));
  r[3] = "2026-02-28";
  assert.throws(() => read([fields, r, r]));
  assert.throws(() => parse(""));
});
test("overpayment and rejection", () => {
  let { E, T } = demo(0);
  let x = run(E, T, [
    { op: "Accept", e: "07", t: "B6" },
    { op: "Reject", e: "04", t: "B3" },
  ]);
  assert.equal(x.used.get("B6").amount, 50000);
  assert.equal(x.reject.size, 1);
  assert.equal(x.refund, 12000);
});
