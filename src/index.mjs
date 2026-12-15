// The library entry point: everything a caller may import.
export { assess, combine } from "./assess.mjs";
export { describe, match } from "./conditions.mjs";
export { DEFAULTS, OUTCOMES, settingsFrom } from "./config.mjs";
export { parseUnifiedDiff } from "./diff.mjs";
export { checksState, diffFacts, familiesIn, pullRequestFacts, tierOf } from "./facts.mjs";
export { toMarkdown } from "./format.mjs";
export { globToRegExp, matchesAny } from "./glob.mjs";
export { DIMENSIONS, LEVELS, QUESTIONS, questionsMarkdown } from "./questions.mjs";
export { baseSettingsOfLocal, baseSettingsOfPullRequest, factsOf, readLocal, readPullRequest } from "./sources.mjs";
