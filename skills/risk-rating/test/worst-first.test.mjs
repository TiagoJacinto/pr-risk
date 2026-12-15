import assert from "node:assert/strict";
import { test } from "node:test";
import { worstFirst } from "../scripts/worst-first.mjs";

const relations = {
  danger: { vagueness: 0.2, complexity: 0.1 },
  vagueness: { danger: 0.6, complexity: 0.5 },
  complexity: { danger: 0.6, vagueness: 0.3 },
};
const demands = (danger, vagueness, complexity) => [
  { name: "vagueness", value: vagueness },
  { name: "danger", value: danger },
  { name: "complexity", value: complexity },
];

test("the worst demand sets the value and the others pull it toward themselves by their relation", () => {
  // danger 9 is worst; vagueness 3 pulls 0.2/2 × 6 = 0.6 and complexity 3 pulls 0.1/2 × 6 = 0.3.
  const result = worstFirst(demands(9, 3, 3), relations);

  assert.equal(result.decided, "danger");
  assert.equal(result.worst, 9);
  assert.ok(Math.abs(result.value - 8.1) < 1e-9);
  assert.deepEqual(
    result.pulls.map((p) => [p.name, p.relation]),
    [["vagueness", 0.2], ["complexity", 0.1]],
  );
});

test("the value never rises above the worst demand", () => {
  assert.equal(worstFirst(demands(6, 6, 6), relations).value, 6);
});

test("of demands tied for the worst, the one giving the higher value counts, whatever their order", () => {
  const forward = worstFirst(demands(9, 9, 3), relations);
  const reversed = worstFirst(demands(9, 9, 3).reverse(), relations);

  // danger as worst: complexity pulls 0.1/2 × 6 = 0.3, giving 8.7; vagueness as worst: complexity pulls 0.5/2 × 6 = 1.5, giving 7.5.
  assert.equal(forward.decided, "danger");
  assert.deepEqual(forward.tied.sort(), ["danger", "vagueness"]);
  assert.equal(forward.value, reversed.value);
  assert.equal(reversed.decided, "danger");
});

test("one demand alone is its own value", () => {
  assert.deepEqual(worstFirst([{ name: "danger", value: 4 }], {}), { value: 4, decided: "danger", worst: 4, tied: ["danger"], pulls: [] });
});

test("a missing relation is an error, not a silent zero", () => {
  assert.throws(() => worstFirst(demands(9, 3, 3), { danger: { vagueness: 0.2 } }), /no relation from danger to complexity/);
});
