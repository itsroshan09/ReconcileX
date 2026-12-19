import test from "node:test";
import assert from "node:assert/strict";
import { run, money, parse, quote } from "./core.mjs";
const row = (id, ref = "001", amount = 500, date = "2026-01-01") => ({
  id,
  ref,
  amount,
  date,
  name: "A",
});
const a = row("a"),
  b = row("b"),
  p = row("p");
test("strict evidence", () => {
  assert.equal(run([a], [p]).paid, 500);
  for (const x of [
    row("x", "1"),
    row("x", "001", 501),
    row("x", "001", 500, "2026-01-05"),
  ])
    assert.equal(run([a], [x]).paid, 0);
  assert.equal(run([a, b], [p]).paid, 0);
  assert.equal(run([a], [p, b]).paid, 0);
});
test("split, reuse and undo", () => {
  const bank = [row("x", "", 200), row("y", "", 300)];
  const events = bank.map((t) => ({ op: "Accept", e: "a", t: t.id }));
  assert.equal(run([a], bank, events).paid, 500);
  assert.throws(() => run([a], bank, [events[0], events[0]]));
  assert.equal(run([a], bank, [...events, { op: "Undo" }]).paid, 200);
});
test("csv and paise", () => {
  assert.equal(money("1,23,456.70"), 12345670);
  assert.throws(() => money("1.001"));
  assert.throws(() => parse('"bad'));
  assert.equal(parse('\ufeffa,b\n1,"x,y"')[1][1], "x,y");
  assert.ok(quote(" =4").includes("'"));
});
