// The risk rubric: what each danger level and a one-way step mean. The only copy; every skill that rates risk imports it.
// choose-model sends these texts to its decision models, whose cached answers and evaluation (2026-12-08) assume them
// word for word: change a text only together with a re-run of that evaluation.

export const LEVELS = ["low", "medium", "high"];

/** The consequence of a subtle mistake, per level. */
export const DANGER = {
  low: "Cosmetic or easily noticed; no data, security or public-interface impact",
  medium: "Wrong results users rely on, privacy or permission slips, or a broken internal contract",
  high: "Data loss, unrecoverable data, unauthorized access, spend or production outage, or a broken public interface",
};

/** Whether a step can be undone: true is a one-way step. */
export const ONE_WAY = {
  true: "At least one step is hard or impossible to reverse",
  false: "Every step can be reverted by reverting the code",
};

/** The rubric as Markdown, for people and for skills that print it instead of restating it. */
export const rubricMarkdown = () =>
  [
    "## Danger: the consequence of a subtle mistake",
    "",
    ...LEVELS.map((level) => `- **${level}:** ${DANGER[level]}`),
    "",
    "## One-way step",
    "",
    `- **one-way:** ${ONE_WAY.true}`,
    `- **two-way:** ${ONE_WAY.false}`,
  ].join("\n");
