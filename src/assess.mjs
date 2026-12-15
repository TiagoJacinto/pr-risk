// The decision: dimension levels from facts and judgments, a worst-first score (after choose-model's task need), and who
// may merge. Pure functions over (facts, judgments, settings).
import { describe, match } from "./conditions.mjs";
import { OUTCOMES } from "./config.mjs";
import { maxLevel } from "./facts.mjs";
import { DIMENSIONS, LEVELS } from "./questions.mjs";

const levelOf = (score, thresholds) => (score >= thresholds.high ? "high" : score >= thresholds.medium ? "medium" : "low");

/**
 * Worst-first score of dimension levels: the worst dimension sets the score and each other dimension pulls it toward
 * itself by its relation, so a weighted average never hides one bad dimension. When dimensions tie for the worst,
 * the one giving the higher score counts, so their order never decides.
 */
export function combine(levels, settings) {
  const demands = Object.entries(levels).map(([name, level]) => ({ name, value: settings.levels[level] }));
  const top = Math.max(...demands.map((d) => d.value));
  const options = demands
    .filter((d) => d.value === top)
    .map((worst) => {
      const others = demands.filter((d) => d !== worst);
      const pulls = others
        .map((d) => ({ name: d.name, pull: ((settings.relations[worst.name]?.[d.name] ?? 0) / others.length) * (worst.value - d.value) }))
        .filter((p) => p.pull > 0);
      return { decidedBy: worst.name, pulls, score: worst.value - pulls.reduce((total, p) => total + p.pull, 0) };
    });
  const best = options.reduce((a, b) => (b.score > a.score ? b : a));
  return { ...best, level: levelOf(best.score, settings.thresholds) };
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
    ...ruleHits.map((rule) => ({ outcome: rule.outcome, because: rule.because, when: describe(rule.when) })),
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
