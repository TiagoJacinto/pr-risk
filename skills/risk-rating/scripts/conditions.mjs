// Conditions: data that both decides and documents. A condition is an object whose keys all must hold (AND):
//   fact: value        the fact equals the value (a boolean for a flag)
//   fact: [a, b]       the fact is one of the values
//   fact: {min, max}   the number is in range (either bound optional; "$name" reads another fact)
//   any: [cond, …]     at least one condition holds (an empty list never holds)
// An empty condition always holds. The same object is described in words by `describe`, so the doc cannot drift from the logic.

const NUMBER_MAX = 10;
const isRange = (v) => v && typeof v === "object" && !Array.isArray(v);
const resolve = (v, facts) => (typeof v === "string" && v.startsWith("$") ? facts[v.slice(1)] : v);

export function match(cond, facts) {
  return Object.entries(cond).every(([name, want]) => {
    if (name === "any") return want.some((c) => match(c, facts));
    const got = facts[name];
    if (isRange(want)) return got >= (resolve(want.min, facts) ?? -Infinity) && got <= (resolve(want.max, facts) ?? Infinity);
    return Array.isArray(want) ? want.includes(got) : got === want;
  });
}

// Every fact name a condition reads, including "$name" references.
export function factsUsed(cond) {
  return Object.entries(cond).flatMap(([name, want]) => {
    if (name === "any") return want.flatMap(factsUsed);
    const refs = isRange(want) ? Object.values(want).filter((v) => typeof v === "string" && v.startsWith("$")).map((v) => v.slice(1)) : [];
    return [name, ...refs];
  });
}

// Words for a condition. `vocab` maps each fact to its phrasing: `{ label }` for a value or range, or `{ true, false }` phrases for a flag
// (`{roles}` in a phrase is filled by `roles(fact, value)`). `values` resolves "$name" references; `otherwise` words an empty condition.
export function describe(cond, vocab, { roles = () => "", values = {}, otherwise = "otherwise" } = {}) {
  const parts = Object.entries(cond).map(([name, want]) => {
    if (name === "any") return want.length ? want.map((c) => describe(c, vocab, { roles, values, otherwise })).join(", or ") : "no one";
    const v = vocab[name];
    if (isRange(want)) return `${v.label} ${resolve(want.min, values) ?? 0}–${resolve(want.max, values) ?? NUMBER_MAX}`;
    if (typeof want === "boolean") return v[want].replace("{roles}", roles(name, want));
    return `${v.label} is ${[].concat(want).join(" or ")}`;
  });
  return parts.length ? parts.join(" and ") : otherwise;
}
