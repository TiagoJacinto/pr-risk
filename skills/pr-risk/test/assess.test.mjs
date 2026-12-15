import assert from "node:assert/strict";
import { test } from "node:test";
import { assess, combine } from "../src/assess.mjs";
import { DEFAULTS, settingsFrom } from "../src/config.mjs";
import { DIMENSIONS } from "../src/questions.mjs";

const all = (level, overrides = {}) => ({ ...Object.fromEntries(DIMENSIONS.map((d) => [d, level])), ...overrides });
const judged = (levels, family = "OpenAI") => ({
  by: { model: "reviewer", family },
  ratings: Object.fromEntries(Object.entries(levels).map(([d, level]) => [d, { level, why: `${d} is ${level}` }])),
});
const facts = (overrides = {}) => ({
  files: 1,
  linesAdded: 1,
  linesRemoved: 0,
  pathTier: "low",
  highPaths: [],
  oneWay: false,
  oneWayHits: [],
  testsChanged: true,
  sourceChanged: true,
  tamper: false,
  isPullRequest: true,
  checks: "success",
  draft: false,
  conflicts: false,
  behind: false,
  diffMissing: false,
  authorFamilies: ["Anthropic"],
  ...overrides,
});

test("one high dimension is never averaged away: a one-way step on a small, tested change is high", () => {
  // merge-risk's weighted average rates this case low (10.5 / 7.5 = 1.4).
  const result = combine(all("low", { rollback: "high" }), DEFAULTS);

  assert.equal(result.level, "high");
  assert.equal(result.decidedBy, "rollback");
});

test("a soft weakness on a harmless change stays low, a strong one does not", () => {
  const softly = combine(all("low", { verification: "medium" }), DEFAULTS);
  const strongly = combine(all("low", { verification: "high" }), DEFAULTS);

  assert.deepEqual([softly.level, strongly.level], ["low", "medium"]);
});

test("medium impact alone is medium, and two soft weaknesses compound", () => {
  const impact = combine(all("low", { impact: "medium" }), DEFAULTS);
  const both = combine(all("low", { verification: "medium", detection: "medium" }), DEFAULTS);

  assert.deepEqual([impact.level, both.level], ["medium", "medium"]);
});

test("the order of tied worst dimensions never changes the score", () => {
  const levels = all("low", { verification: "high", impact: "high" });
  const reversed = Object.fromEntries(Object.entries(levels).reverse());

  assert.equal(combine(levels, DEFAULTS).score, combine(reversed, DEFAULTS).score);
});

test("a fully judged low-risk change with green checks and an independent reviewer may be merged by an agent", () => {
  const result = assess({ facts: facts(), judgments: judged(all("low")), settings: DEFAULTS });

  assert.equal(result.risk, "low");
  assert.equal(result.merger, "agent");
  assert.deepEqual(result.reasons, []);
});

test("without judgments the risk counts every unjudged dimension as high, and the floor shows what facts prove", () => {
  const result = assess({ facts: facts(), judgments: null, settings: DEFAULTS });

  assert.equal(result.risk, "high");
  assert.equal(result.floor.risk, "low");
  assert.equal(result.merger, "person");
  assert.ok(result.reasons.some((r) => r.because.startsWith("not judged")));
});

test("a reviewer from an author's family, or of no stated family, cannot clear a change for an agent", () => {
  const same = assess({ facts: facts(), judgments: judged(all("low"), "Anthropic"), settings: DEFAULTS });
  const unstated = assess({ facts: facts(), judgments: { ...judged(all("low")), by: { model: "x" } }, settings: DEFAULTS });

  assert.deepEqual([same.merger, unstated.merger], ["person", "person"]);
});

test("facts overrule a lenient judgment: a high-risk path makes impact high", () => {
  const result = assess({ facts: facts({ pathTier: "high", highPaths: ["deploy/x"] }), judgments: judged(all("low")), settings: DEFAULTS });

  assert.equal(result.dimensions.impact.level, "high");
  assert.equal(result.dimensions.impact.from, "facts");
  assert.equal(result.merger, "person");
});

test("failing or running checks, a draft, a conflict or a stale head block the merge", () => {
  const cases = [{ checks: "failure" }, { checks: "pending" }, { draft: true }, { conflicts: true }, { behind: true }];
  const mergers = cases.map((overrides) => assess({ facts: facts(overrides), judgments: judged(all("low")), settings: DEFAULTS }).merger);

  assert.deepEqual(mergers, cases.map(() => "blocked"));
});

test("removed tests and one-way steps go to a person whatever the judgment", () => {
  const tampered = assess({ facts: facts({ tamper: true }), judgments: judged(all("low")), settings: DEFAULTS });
  const oneWay = assess({ facts: facts({ oneWay: true }), judgments: judged(all("low")), settings: DEFAULTS });

  assert.deepEqual([tampered.merger, oneWay.merger], ["person", "person"]);
  assert.equal(oneWay.risk, "high");
});

test("a repository may let agents merge medium risk", () => {
  const settings = settingsFrom({ agentClears: "medium" });
  const result = assess({ facts: facts({ pathTier: "medium" }), judgments: judged(all("low")), settings });

  assert.equal(result.risk, "medium");
  assert.equal(result.merger, "agent");
});

test("judgments with an unknown level are refused", () => {
  assert.throws(() => assess({ facts: facts(), judgments: judged(all("fine")), settings: DEFAULTS }), /invalid judgments/);
});

test("settings that cannot work are refused", () => {
  assert.throws(() => settingsFrom({ agentClears: "sometimes" }), /unknown level/);
});
