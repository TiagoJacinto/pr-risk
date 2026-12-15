// The library entry point: everything a caller may import. The shared rubric, scoring and conditions are risk-rating's.
export { assess, combine, words } from "./assess.mjs";
export { DEFAULTS, OUTCOMES, settingsFrom } from "./config.mjs";
export { parseUnifiedDiff } from "./diff.mjs";
export { checksState, diffFacts, familiesIn, pullRequestFacts, tierOf } from "./facts.mjs";
export { toMarkdown } from "./format.mjs";
export { globToRegExp, matchesAny } from "./glob.mjs";
export { DIMENSIONS, LEVELS, QUESTIONS, questionsMarkdown } from "./questions.mjs";
export { baseSettingsOfLocal, baseSettingsOfPullRequest, factsOf, readLocal, readPullRequest } from "./sources.mjs";
