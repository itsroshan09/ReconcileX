import { run, sum } from "./core.mjs";
import assert from "node:assert/strict";
import test from "node:test";
test("100 reproducible ledgers and scale", () => {
  let seed = 41;
  const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n;
  for (let n of [...Array(100).fill(60), 1000, 10000]) {
    let E = Array.from({ length: n }, (_, i) => ({
      id: String(i),
      name: "Test",
      date: "2026-01-01",
      amount: 1 + rnd(500),
      ref: String(rnd(n * 2)),
    }));
    let T = E.map((x) => ({ ...x, amount: rnd(4) ? x.amount : -x.amount }));
    let start = performance.now(),
      a = run(E, T);
    if (n >= 1000) console.log(n, performance.now() - start, "ms");
    let oracle = 0,
      seen = new Set();
    for (let t of T) {
      let match = a.used.get(t.id);
      if (match) {
        assert.ok(match.amount <= t.amount && !seen.has(match.e));
        seen.add(match.e);
        oracle += match.amount;
      }
    }
    assert.equal(oracle + a.outstanding, sum(E));
    assert.equal(oracle + a.free - a.refund, sum(T));
    assert.equal(a.paid, run(E.reverse(), T.reverse()).paid);
    if (n === 60)
      assert.equal(
        oracle,
        T.filter(
          (t) => t.amount > 0 && E.filter((e) => e.ref === t.ref).length === 1,
        ).reduce((v, t) => v + t.amount, 0),
      );
  }
});
