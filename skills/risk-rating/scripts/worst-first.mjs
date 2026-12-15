// Worst-first blending of risk demands (first written as choose-model's task need). The worst demand sets the value;
// each other demand pulls it toward itself by relations[worst][other] / (number of other demands) of the gap, so a
// relation of 0 ignores that demand and 1 for every other demand gives their mean. The value never rises above the
// worst demand, so one bad demand is never averaged away. When demands tie for the worst, the one giving the higher
// value counts, so the order of the demands never decides.

/**
 * @param {{ name: string, value: number }[]} demands  at least one
 * @param {Record<string, Record<string, number>>} relations  relations[worst][other], 0–1, for every pair that can occur
 * @returns {{ value: number, decided: string, worst: number, tied: string[], pulls: { name: string, value: number, relation: number, pull: number }[] }}
 */
export function worstFirst(demands, relations) {
  if (!demands.length) throw new Error("worstFirst needs at least one demand");
  const top = Math.max(...demands.map((d) => d.value));
  const options = demands
    .filter((d) => d.value === top)
    .map((worst) => {
      const others = demands.filter((d) => d !== worst);
      const pulls = others.map((d) => {
        const relation = relations[worst.name]?.[d.name];
        if (relation == null) throw new Error(`no relation from ${worst.name} to ${d.name}`);
        return { name: d.name, value: d.value, relation, pull: (relation / others.length) * (worst.value - d.value) };
      });
      return { worst, pulls, blended: worst.value - pulls.reduce((sum, p) => sum + p.pull, 0) };
    });
  const best = options.reduce((a, b) => (b.blended > a.blended ? b : a));
  return { value: best.blended, decided: best.worst.name, worst: top, tied: options.map((o) => o.worst.name), pulls: best.pulls };
}
