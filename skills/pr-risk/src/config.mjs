// Settings and the default rules. A repository's `.pr-risk.json` replaces any top-level key it sets.
// Every number here is a starting guess, to be tuned from recorded outcomes (see README "Calibrate").
import { DIMENSIONS, LEVELS } from "./questions.mjs";

export const DEFAULTS = {
  // A level's value on the 0–10 risk scale.
  levels: { low: 3, medium: 6, high: 9 },
  // The least score of each level.
  thresholds: { medium: 5, high: 7.5 },
  // The score starts at the worst dimension. Each other dimension pulls it toward itself by
  // relations[worst][other] / (number of other dimensions) of the gap. Impact and rollback barely move:
  // a one-way or dangerous change stays high however well it is tested. A soft weakness on a harmless change
  // is pulled down toward the harmless impact.
  relations: {
    impact: { rollback: 0.1, verification: 0.1, detection: 0.1, alignment: 0.1 },
    rollback: { impact: 0.1, verification: 0.1, detection: 0.1, alignment: 0.1 },
    verification: { impact: 0.8, rollback: 0.4, detection: 0.2, alignment: 0.1 },
    detection: { impact: 0.8, rollback: 0.4, verification: 0.2, alignment: 0.1 },
    alignment: { impact: 0.8, rollback: 0.4, verification: 0.3, detection: 0.1 },
  },
  // Impact floor of each changed path: the highest level any of its globs gives, else `default`.
  // Deny by default: a path nobody classified counts as high.
  paths: { default: "high", low: [], medium: [], high: [] },
  // A file whose diff matches one of these is a one-way step. `added` / `removed` are regexes over changed lines;
  // `deleted: true` matches deleting a file.
  oneWay: [
    {
      paths: ["**/*.sql", "**/migrations/**"],
      added: "\\b(?:DROP|TRUNCATE|RENAME|DELETE\\s+FROM)\\b",
      because: "a destructive schema or data change",
    },
  ],
  tests: {
    paths: ["**/*.test.*", "**/*.spec.*", "**/test/**", "**/tests/**", "**/e2e/**", "**/__tests__/**"],
    // One test or suite declared on a line.
    declaration: "\\b(?:it|test|describe)(?:\\.each\\b[^(]*)?\\s*\\(",
    // A test skipped or focused on a line.
    skip: "\\.(?:skip|only|todo)\\s*\\(|\\b(?:xit|xtest|xdescribe)\\s*\\(",
  },
  docs: { paths: ["**/*.md", "docs/**"] },
  // Families a commit's Co-Authored-By trailer names, matched case-insensitively.
  families: [
    { family: "Anthropic", pattern: "claude|anthropic|opus|sonnet|haiku|fable" },
    { family: "OpenAI", pattern: "\\bgpt|openai|codex|luna" },
    { family: "Google", pattern: "gemini|google|antigravity" },
  ],
  // The highest risk an agent may merge. Above it, a person merges.
  agentClears: "low",
  // Dimension floors from facts: when the condition holds, the dimension is at least the level.
  floors: [
    { when: { pathTier: "high" }, dimension: "impact", level: "high", because: "a changed path is high risk" },
    { when: { pathTier: "medium" }, dimension: "impact", level: "medium", because: "a changed path is medium risk" },
    { when: { oneWay: true }, dimension: "rollback", level: "high", because: "a step is one-way" },
    { when: { tamper: true }, dimension: "verification", level: "high", because: "tests were removed or skipped" },
    {
      when: { sourceChanged: true, testsChanged: false },
      dimension: "verification",
      level: "medium",
      because: "code changed without a test change",
    },
  ],
  // Who may merge: the most restrictive outcome of every matching rule and of the risk wins.
  // Outcomes, least to most restrictive: agent, person, blocked.
  rules: [
    { when: { checks: "failure" }, outcome: "blocked", because: "a check failed" },
    { when: { checks: "pending" }, outcome: "blocked", because: "checks are still running" },
    { when: { checks: ["none", "unknown"] }, outcome: "person", because: "no checks ran on this head" },
    { when: { draft: true }, outcome: "blocked", because: "the pull request is a draft" },
    { when: { conflicts: true }, outcome: "blocked", because: "the head conflicts with the base" },
    { when: { behind: true }, outcome: "blocked", because: "the head is behind the base" },
    { when: { tamper: true }, outcome: "person", because: "tests were removed or skipped" },
    { when: { oneWay: true }, outcome: "person", because: "a step is one-way" },
    { when: { diffMissing: true }, outcome: "person", because: "the diff could not be read" },
    { when: { reviewerIndependent: false }, outcome: "person", because: "the judging model is not from a family other than the authors'" },
  ],
};

export const OUTCOMES = ["agent", "person", "blocked"];

const problems = (settings) => [
  ...LEVELS.filter((level) => typeof settings.levels?.[level] !== "number").map((level) => `levels.${level} must be a number`),
  ...[settings.paths.default, settings.agentClears].filter((level) => !LEVELS.includes(level)).map((level) => `unknown level "${level}"`),
  ...settings.floors.filter((f) => !DIMENSIONS.includes(f.dimension) || !LEVELS.includes(f.level)).map((f) => `bad floor ${JSON.stringify(f)}`),
  ...settings.rules.filter((r) => !OUTCOMES.includes(r.outcome)).map((r) => `bad rule outcome ${JSON.stringify(r)}`),
  ...DIMENSIONS.filter((d) => !settings.relations[d]).map((d) => `relations.${d} is missing`),
];

/** The defaults with a repository's settings over them; throws on settings that cannot work. */
export function settingsFrom(repoSettings = {}) {
  const settings = { ...DEFAULTS, ...repoSettings };
  const found = problems(settings);
  if (found.length) throw new Error(`invalid pr-risk settings: ${found.join("; ")}`);
  return settings;
}
