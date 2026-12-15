import assert from "node:assert/strict";
import { test } from "node:test";
import { settingsFrom } from "../src/config.mjs";
import { parseUnifiedDiff } from "../src/diff.mjs";
import { checksState, diffFacts, familiesIn } from "../src/facts.mjs";
import { matchesAny } from "../src/glob.mjs";

const file = (path, { added = [], removed = [], status = "modified", oldPath = path } = {}) => ({ path, oldPath, status, added, removed });

test("globs: ** spans directories, * stays in one segment, {a,b} picks alternatives", () => {
  const cases = [
    ["a/b.test.ts", ["**/*.test.*"], true],
    ["b.test.ts", ["**/*.test.*"], true],
    ["docs/a/b.md", ["docs/**"], true],
    ["docsx/a.md", ["docs/**"], false],
    ["apps/x/src/redact.ts", ["apps/*/src/{redact,gitops}.ts"], true],
    ["apps/x/y/src/redact.ts", ["apps/*/src/redact.ts"], false],
    ["a.b", ["a?b"], true],
    ["a/b", ["a?b"], false],
  ];

  assert.deepEqual(
    cases.map(([path, globs]) => matchesAny(path, globs)),
    cases.map(([, , want]) => want),
  );
});

test("a unified diff gives each file's paths, status and changed lines", () => {
  const diff = [
    "diff --git a/src/a.ts b/src/a.ts",
    "index 1..2 100644",
    "--- a/src/a.ts",
    "+++ b/src/a.ts",
    "@@ -1,2 +1,2 @@",
    " keep",
    "-old",
    "+new",
    "+++ still an added line",
    "diff --git a/new.md b/new.md",
    "new file mode 100644",
    "--- /dev/null",
    "+++ b/new.md",
    "@@ -0,0 +1 @@",
    "+hello",
    "diff --git a/gone.ts b/gone.ts",
    "deleted file mode 100644",
    "--- a/gone.ts",
    "+++ /dev/null",
    "@@ -1 +0,0 @@",
    "-bye",
    "diff --git a/old/x.ts b/new/x.ts",
    "similarity index 100%",
    "rename from old/x.ts",
    "rename to new/x.ts",
    "",
  ].join("\n");

  assert.deepEqual(parseUnifiedDiff(diff), [
    { path: "src/a.ts", oldPath: "src/a.ts", status: "modified", added: ["new", "++ still an added line"], removed: ["old"] },
    { path: "new.md", oldPath: "new.md", status: "added", added: ["hello"], removed: [] },
    { path: "gone.ts", oldPath: "gone.ts", status: "deleted", added: [], removed: ["bye"] },
    { path: "new/x.ts", oldPath: "old/x.ts", status: "renamed", added: [], removed: [] },
  ]);
});

test("a file takes the highest tier of its globs, and moving a high-risk file away keeps it high", () => {
  const settings = settingsFrom({ paths: { default: "medium", low: ["**/*.md"], medium: [], high: ["secrets/**"] } });
  const facts = diffFacts([file("secrets/notes.md"), file("public/x.ts", { oldPath: "secrets/x.ts", status: "renamed" })], settings);

  assert.equal(facts.pathTier, "high");
  assert.deepEqual(facts.highPaths, ["secrets/notes.md", "public/x.ts"]);
});

test("an unclassified path counts as high by default", () => {
  assert.equal(diffFacts([file("anything.ts")], settingsFrom()).pathTier, "high");
});

test("removing tests is tampering, moving them between files is not", () => {
  const settings = settingsFrom();
  const removed = diffFacts([file("test/a.test.ts", { removed: ['test("x", () => {'] })], settings);
  const moved = diffFacts(
    [file("test/a.test.ts", { removed: ['test("x", () => {'] }), file("test/b.test.ts", { added: ['test("x", () => {'] })],
    settings,
  );

  assert.deepEqual([removed.tamper, removed.testsRemoved], [true, 1]);
  assert.equal(moved.tamper, false);
});

test("adding .skip or .only is tampering", () => {
  const facts = diffFacts([file("test/a.test.ts", { added: ['test.skip("x", () => {'] })], settingsFrom());

  assert.deepEqual([facts.tamper, facts.testsSkipped], [true, 1]);
});

test("a destructive line in a migration is a one-way step", () => {
  const facts = diffFacts([file("db/migrations/002.sql", { added: ["ALTER TABLE runs DROP COLUMN note;"] })], settingsFrom());

  assert.equal(facts.oneWay, true);
  assert.deepEqual(facts.oneWayHits, [{ path: "db/migrations/002.sql", because: "a destructive schema or data change" }]);
});

test("code changed without tests, and docs alone, are told apart", () => {
  const settings = settingsFrom();
  const code = diffFacts([file("src/a.ts")], settings);
  const docs = diffFacts([file("docs/a.md")], settings);

  assert.deepEqual([code.sourceChanged, code.testsChanged], [true, false]);
  assert.equal(docs.sourceChanged, false);
});

test("checks: any failure fails, anything unfinished is pending, nothing is none", () => {
  const run = (status, conclusion) => ({ __typename: "CheckRun", status, conclusion });

  assert.deepEqual(
    [
      checksState([run("COMPLETED", "SUCCESS"), run("COMPLETED", "SKIPPED")]),
      checksState([run("COMPLETED", "SUCCESS"), run("IN_PROGRESS", null)]),
      checksState([run("COMPLETED", "SUCCESS"), { __typename: "StatusContext", state: "ERROR" }]),
      checksState([]),
    ],
    ["success", "pending", "failure", "none"],
  );
});

test("authors' model families come from Co-Authored-By trailers", () => {
  const texts = ["feat: x\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>", "fix: y\n\nCo-authored-by: GPT-6.2 Codex <codex@openai.com>"];

  assert.deepEqual(familiesIn(texts, settingsFrom().families), ["Anthropic", "OpenAI"]);
});
