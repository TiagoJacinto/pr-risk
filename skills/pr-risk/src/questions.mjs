// The five dimensions of merge risk and the question a reviewing model answers for each, with concrete levels.
// Categories after warpdotdev/common-skills merge-risk. Impact and rollback use risk-rating's rubric (DANGER, ONE_WAY);
// print the whole set with `pr-risk questions` instead of restating it.
import { DANGER, LEVELS, ONE_WAY } from "../../risk-rating/scripts/index.mjs";

export { LEVELS };

export const QUESTIONS = {
  impact: {
    question: "What is the worst plausible consequence of a subtle mistake in this change once it is merged and deployed?",
    levels: DANGER,
  },
  rollback: {
    question: "How hard is this change to undo once merged and deployed?",
    levels: {
      low: ONE_WAY.false,
      medium: "A revert works but needs a follow-up step: re-run a job, clear a cache, tell someone",
      high: `${ONE_WAY.true}: a destructive data or schema change, a published API or package, sent messages, deleted resources`,
    },
  },
  verification: {
    question: "How well does the evidence show the change works, edge cases included?",
    levels: {
      low: "Tests exercise the changed behavior and its edge cases; a UI change has before-and-after proof",
      medium: "The main path is tested; some edge cases are only reasoned about, or UI proof is partial",
      high: "Behavior is untested or only asserted; a UI or performance change has no proof",
    },
  },
  detection: {
    question: "If this breaks in production, how soon would someone find out without a user reporting it?",
    levels: {
      low: "A check, alert or monitored flow fails within minutes, or nothing in it can break at runtime",
      medium: "It shows in logs or a dashboard someone reads, within a day",
      high: "It fails silently: swallowed errors, fallbacks that hide breakage, or no signal at all",
    },
  },
  alignment: {
    question: "Does the change do what its description and source issue ask, and nothing undocumented?",
    levels: {
      low: "It matches the issue; assumptions and drive-by changes are stated",
      medium: "It mostly matches; small undocumented assumptions or drive-bys",
      high: "It diverges from the issue, or makes significant undocumented changes",
    },
  },
};

export const DIMENSIONS = Object.keys(QUESTIONS);

/** The questions as Markdown, with the JSON shape the answers take. */
export const questionsMarkdown = () =>
  [
    "Rate each dimension low, medium or high risk. Answer from the diff, the description, the linked issue and the evidence.",
    ...DIMENSIONS.map(
      (name) =>
        `\n## ${name}\n\n${QUESTIONS[name].question}\n\n${LEVELS.map((level) => `- **${level}:** ${QUESTIONS[name].levels[level]}`).join("\n")}`,
    ),
    "\n## Answer\n\nWrite this JSON to a file and pass it with `--judgments <file>`:\n",
    "```json",
    JSON.stringify(
      {
        by: { model: "<model id>", family: "<Anthropic | OpenAI | Google | …>" },
        ratings: Object.fromEntries(DIMENSIONS.map((name) => [name, { level: "low | medium | high", why: "<one sentence, with file links>" }])),
      },
      null,
      2,
    ),
    "```",
  ].join("\n");
