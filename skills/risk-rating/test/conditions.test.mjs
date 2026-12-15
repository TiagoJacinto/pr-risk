// Tests for conditions.mjs. Run: node --test "skills/*/test/*.test.mjs" (from the risk-skills repository)
import { test } from "node:test";
import assert from "node:assert/strict";
import { match, describe, factsUsed } from "../scripts/conditions.mjs";

test("all keys of a condition must hold; an empty condition always holds", () => {
  assert.equal(match({}, {}), true);
  assert.equal(match({ a: 1, b: true }, { a: 1, b: true }), true);
  assert.equal(match({ a: 1, b: true }, { a: 1, b: false }), false);
});

test("a list holds for any of its values, and a flag is an exact boolean", () => {
  assert.equal(match({ danger: ["medium", "high"] }, { danger: "high" }), true);
  assert.equal(match({ danger: ["medium", "high"] }, { danger: "low" }), false);
  assert.equal(match({ fixer: false }, { fixer: false }), true);
  assert.equal(match({ fixer: false }, { fixer: undefined }), false);
});

test("a range holds inclusively, either bound is optional, and a $name bound reads another fact", () => {
  assert.equal(match({ n: { max: 3 } }, { n: 3 }), true);
  assert.equal(match({ n: { max: 3 } }, { n: 4 }), false);
  assert.equal(match({ n: { min: 7 } }, { n: 7 }), true);
  assert.equal(match({ n: { min: 7 } }, { n: 6 }), false);
  assert.equal(match({ n: { min: "$floor" } }, { n: 5, floor: 5 }), true);
  assert.equal(match({ n: { min: "$floor" } }, { n: 4, floor: 5 }), false);
});

test("any holds when one condition holds, and an empty any never holds", () => {
  assert.equal(match({ any: [{ a: 1 }, { b: 2 }] }, { a: 0, b: 2 }), true);
  assert.equal(match({ any: [{ a: 1 }, { b: 2 }] }, { a: 0, b: 0 }), false);
  assert.equal(match({ any: [] }, {}), false);
});

test("factsUsed lists every fact a condition reads, including $name bounds", () => {
  assert.deepEqual(factsUsed({ a: 1, any: [{ b: true }, { c: { min: "$d" } }] }).sort(), ["a", "b", "c", "d"]);
});

const vocab = { danger: { label: "danger" }, n: { label: "definedness" }, fixer: { true: "a fixer", false: "not a fixer" }, role: { true: "a role ({roles})" } };

test("describe words each kind of condition", () => {
  assert.equal(describe({ danger: "high" }, vocab), "danger is high");
  assert.equal(describe({ danger: ["medium", "high"] }, vocab), "danger is medium or high");
  assert.equal(describe({ n: { max: 3 } }, vocab), "definedness 0–3");
  assert.equal(describe({ n: { min: "$m" } }, vocab, { values: { m: 7 } }), "definedness 7–10");
  assert.equal(describe({ fixer: true, danger: "low" }, vocab), "a fixer and danger is low");
  assert.equal(describe({ any: [{ fixer: false }, { danger: "low" }] }, vocab), "not a fixer, or danger is low");
});

test("describe words an empty condition, an empty any, and fills role names", () => {
  assert.equal(describe({}, vocab, { otherwise: "anyone" }), "anyone");
  assert.equal(describe({ any: [] }, vocab), "no one");
  assert.equal(describe({ role: true }, vocab, { roles: (name, value) => `${name}=${value}` }), "a role (role=true)");
});
