// The decision: dimension levels from facts and judgments, a worst-first score (risk-rating's worstFirst), and who
// may merge. Pure functions over (facts, judgments, settings).
import { OUTCOMES } from "./config.mjs";
import { maxLevel } from "./facts.mjs";
import { DIMENSIONS } from "./questions.mjs";
import { LEVELS, describe, factsUsed, match, worstFirst } from "../../risk-rating/scripts/index.mjs";

const levelOf = (score, thresholds) => (score >= thresholds.high ? "high" : score >= thresholds.medium ? "medium" : "low");

/** A condition in words, each fact named as it is. */
export const words = (condition) =>
  describe(condition, Object.fromEntries(factsUsed(condition).map((name) => [name, { label: name, true: name, false: `not ${name}` }])), {
    otherwise: "always",
  });

/** Worst-first score of dimension levels: one bad dimension is never averaged away. */
export function combine(levels, settings) {
  const demands = Object.entries(levels).map(([name, level]) => ({ name, value: settings.levels[level] }));
  const { value, decided, pulls } = worstFirst(demands, settings.relations);
  return { decidedBy: decided, score: value, pulls: pulls.filter((p) => p.pull > 0), level: levelOf(value, settings.thresholds) };
}

const floorsFor = (dimension, facts, settings) =>
  settings.floors.filter((floor) => floor.dimension === dimension && match(floor.when, facts));

/**
 * Each dimension's level and where it came from. A fact floor always counts. With `unknownAs` "high", a dimension
 * nobody judged is high: an agent may merge only what someone judged.
 */
function dimensions(facts, judgments, settings, unknownAs) {
  return Object.fromEntries(
    DIMENSIONS.map((name) => {
      const floors = floorsFor(name, facts, settings);
      const floor = floors.length ? maxLevel(floors.map((f) => f.level)) : null;
      const judged = judgments?.ratings?.[name];
      const base = judged?.level ?? unknownAs;
      const level = maxLevel([base, floor ?? "low"]);
      const fromFacts = floor != null && LEVELS.indexOf(floor) >= LEVELS.indexOf(base);
      return [
        name,
        {
          level,
          from: fromFacts ? "facts" : judged ? "judgment" : "unknown",
          why: fromFacts ? floors.filter((f) => f.level === floor).map((f) => f.because).join("; ") : (judged?.why ?? "not judged"),
        },
      ];
    }),
  );
}

const restrictive = (outcomes) => outcomes.reduce((a, b) => (OUTCOMES.indexOf(b) > OUTCOMES.indexOf(a) ? b : a), "agent");

function validateJudgments(judgments) {
  if (!judgments) return;
  const bad = Object.entries(judgments.ratings ?? {}).filter(([name, r]) => !DIMENSIONS.includes(name) || !LEVELS.includes(r?.level));
  if (bad.length) throw new Error(`invalid judgments: ${bad.map(([name]) => name).join(", ")}; levels are ${LEVELS.join(", ")}`);
}

/**
 * The assessment: `risk` counts unjudged dimensions as high, `floor` is what the facts alone prove, and `merger` is
 * agent, person or blocked: the most restrictive of the risk and every matching rule.
 */
export function assess({ facts: given, judgments, settings }) {
  validateJudgments(judgments);
  const reviewer = judgments?.by?.family;
  const facts = {
    ...given,
    judged: DIMENSIONS.every((name) => judgments?.ratings?.[name]),
    reviewerIndependent: judgments ? !!reviewer && !(given.authorFamilies ?? []).includes(reviewer) : "unknown",
  };
  const dims = dimensions(facts, judgments, settings, "high");
  const risk = combine(Object.fromEntries(DIMENSIONS.map((name) => [name, dims[name].level])), settings);
  const floorDims = dimensions(facts, null, settings, "low");
  const floor = combine(Object.fromEntries(DIMENSIONS.map((name) => [name, floorDims[name].level])), settings);

  const byRisk = LEVELS.indexOf(risk.level) <= LEVELS.indexOf(settings.agentClears) ? "agent" : "person";
  const ruleHits = settings.rules.filter((rule) => match(rule.when, facts));
  const merger = restrictive([byRisk, ...ruleHits.map((rule) => rule.outcome)]);
  const missing = DIMENSIONS.filter((name) => dims[name].from === "unknown");
  const reasons = [
    ...ruleHits.map((rule) => ({ outcome: rule.outcome, because: rule.because, when: words(rule.when) })),
    ...(byRisk === "person" ? [{ outcome: "person", because: `risk is ${risk.level}, above what an agent may merge (${settings.agentClears})` }] : []),
    ...(missing.length ? [{ outcome: "person", because: `not judged: ${missing.join(", ")}` }] : []),
  ];
  return {
    risk: risk.level,
    score: Math.round(risk.score * 100) / 100,
    decidedBy: risk.decidedBy,
    dimensions: dims,
    floor: { risk: floor.level, decidedBy: floor.decidedBy, dimensions: floorDims },
    merger,
    reasons,
    reviewer: judgments?.by ?? null,
    facts,
  };
}
