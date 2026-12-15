// The command line against a real git repository: a branch's risk, read with the base's settings.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("../src/cli.mjs", import.meta.url));
const lowJudgments = JSON.stringify({
  by: { model: "reviewer", family: "Google" },
  ratings: Object.fromEntries(["impact", "rollback", "verification", "detection", "alignment"].map((d) => [d, { level: "low", why: "fine" }])),
});

function repository() {
  const dir = mkdtempSync(join(tmpdir(), "pr-risk-"));
  const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: dir, encoding: "utf8" });
  git("init", "-q", "-b", "main");
  writeFileSync(join(dir, ".pr-risk.json"), JSON.stringify({ paths: { default: "high", low: ["docs/**"], medium: [], high: [] } }));
  git("add", ".");
  git("commit", "-qm", "base");
  git("checkout", "-qb", "change");
  return { dir, git };
}

const cli = (dir, ...args) => JSON.parse(execFileSync("node", [CLI, ...args], { cwd: dir, encoding: "utf8" }));

test("a docs-only branch is low risk under the base's settings", (t) => {
  const { dir, git } = repository();
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "judgments.json"), lowJudgments);
  mkdirSync(join(dir, "docs"));
  writeFileSync(join(dir, "docs", "guide.md"), "x");
  git("add", "docs");
  git("commit", "-qm", "docs\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>");

  const result = cli(dir, "assess", "--base", "main", "--judgments", "judgments.json");

  assert.equal(result.risk, "low");
  assert.equal(result.settingsFrom, "base .pr-risk.json");
  assert.deepEqual(result.facts.authorFamilies, ["Anthropic"]);
  // Not a pull request, so no checks ran: a person merges.
  assert.equal(result.merger, "person");
});

test("a branch cannot loosen its own rules: the head's .pr-risk.json is ignored", (t) => {
  const { dir, git } = repository();
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, "judgments.json"), lowJudgments);
  writeFileSync(join(dir, ".pr-risk.json"), JSON.stringify({ paths: { default: "low", low: [], medium: [], high: [] } }));
  writeFileSync(join(dir, "server.ts"), "export {};");
  git("add", ".pr-risk.json", "server.ts");
  git("commit", "-qm", "loosen");

  const result = cli(dir, "assess", "--base", "main", "--judgments", "judgments.json");

  assert.equal(result.facts.pathTier, "high");
  assert.equal(result.risk, "high");
});

test("questions and rules print the single copy of the rubric and the active rules", () => {
  const questions = execFileSync("node", [CLI, "questions"], { encoding: "utf8" });
  const rules = execFileSync("node", [CLI, "rules"], { encoding: "utf8" });

  assert.match(questions, /## impact[\s\S]*## rollback[\s\S]*## verification[\s\S]*## detection[\s\S]*## alignment/);
  assert.match(rules, /blocked when checks is failure: a check failed/);
});
