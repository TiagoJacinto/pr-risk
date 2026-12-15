// Conditions: data that both decides and documents (after the choose-model skill's conditions.mjs).
// A condition is an object whose keys all must hold (AND):
//   fact: value        the fact equals the value (a boolean for a flag)
//   fact: [a, b]       the fact is one of the values
//   fact: {min, max}   the number is in range (either bound optional)
//   any: [cond, …]     at least one condition holds (an empty list never holds)
// An empty condition always holds. `describe` words the same object, so a rule's text cannot drift from its logic.

const isRange = (value) => value != null && typeof value === "object" && !Array.isArray(value);

export function match(condition, facts) {
  return Object.entries(condition).every(([name, want]) => {
    if (name === "any") return want.some((inner) => match(inner, facts));
    const got = facts[name];
    if (isRange(want)) return got >= (want.min ?? -Infinity) && got <= (want.max ?? Infinity);
    return Array.isArray(want) ? want.includes(got) : got === want;
  });
}

export function describe(condition) {
  const parts = Object.entries(condition).map(([name, want]) => {
    if (name === "any") return want.length ? `(${want.map(describe).join(", or ")})` : "never";
    if (want === true) return name;
    if (want === false) return `not ${name}`;
    if (isRange(want)) return `${name} ${want.min ?? "…"}–${want.max ?? "…"}`;
    return `${name} is ${[].concat(want).join(" or ")}`;
  });
  return parts.length ? parts.join(" and ") : "always";
}
