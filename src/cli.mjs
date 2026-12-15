#!/usr/bin/env node
// pr-risk assess   --pr <n> [-R owner/name] | --base <ref>   [--judgments <file>] [--config <file>] [--format json|md]
// pr-risk questions                     the questions a reviewing model answers, and the answer's JSON shape
// pr-risk rules     [--config <file>]   the active floors and merge rules, in words
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { assess } from "./assess.mjs";
import { describe } from "./conditions.mjs";
import { settingsFrom } from "./config.mjs";
import { toMarkdown } from "./format.mjs";
import { questionsMarkdown } from "./questions.mjs";
import { baseSettingsOfLocal, baseSettingsOfPullRequest, factsOf, readLocal, readPullRequest } from "./sources.mjs";

const USAGE = `usage:
  pr-risk assess --pr <n> [-R owner/name] [--judgments <file>] [--config <file>] [--format json|md]
  pr-risk assess --base <ref> [--judgments <file>] [--config <file>] [--format json|md]
  pr-risk questions
  pr-risk rules [--config <file>]`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    pr: { type: "string" },
    repo: { type: "string", short: "R" },
    base: { type: "string" },
    judgments: { type: "string" },
    config: { type: "string" },
    format: { type: "string", default: "json" },
    help: { type: "boolean", short: "h" },
  },
});

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const command = positionals[0];

function assessCommand() {
  if (!values.pr === !values.base) throw new Error("give exactly one of --pr <n> or --base <ref>");
  const change = values.pr ? readPullRequest(values.pr, values.repo ?? null) : readLocal(values.base);
  const repoSettings = values.config
    ? readJson(values.config)
    : values.pr
      ? baseSettingsOfPullRequest(change)
      : baseSettingsOfLocal(values.base);
  const settings = settingsFrom(repoSettings ?? {});
  const result = assess({ facts: factsOf(change, settings), judgments: values.judgments ? readJson(values.judgments) : null, settings });
  const located = { ...result, pullRequest: change.pr ? { url: change.pr.url, head: change.pr.headRefOid } : null, settingsFrom: values.config ?? (repoSettings ? "base .pr-risk.json" : "defaults") };
  return values.format === "md" ? toMarkdown(located) : JSON.stringify(located, null, 2);
}

function rulesCommand() {
  const settings = settingsFrom(values.config ? readJson(values.config) : {});
  return [
    `An agent may merge up to ${settings.agentClears} risk. Unclassified paths are ${settings.paths.default} risk.`,
    "",
    "Floors (a dimension is at least this level):",
    ...settings.floors.map((f) => `- ${f.dimension} ≥ ${f.level} when ${describe(f.when)}: ${f.because}`),
    "",
    "Merge rules (the most restrictive outcome wins):",
    ...settings.rules.map((r) => `- ${r.outcome} when ${describe(r.when)}: ${r.because}`),
  ].join("\n");
}

const COMMANDS = { assess: assessCommand, questions: questionsMarkdown, rules: rulesCommand };

if (values.help || !COMMANDS[command]) {
  console.log(USAGE);
  process.exit(values.help ? 0 : 2);
}
try {
  console.log(COMMANDS[command]());
} catch (error) {
  console.error(`pr-risk: ${error.message}`);
  process.exit(1);
}
