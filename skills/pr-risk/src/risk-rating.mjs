// The shared risk-rating skill, installed beside this one. Fails with the install command when it is missing.
const root = new URL("../../risk-rating/scripts/", import.meta.url);

const shared = await import(new URL("index.mjs", root)).catch((error) => {
  throw new Error(
    `pr-risk needs the risk-rating skill at ${root.pathname}: run \`npx skills add TiagoJacinto/risk-skills -g --skill risk-rating\`. (${error.message})`,
  );
});

export const { DANGER, LEVELS, ONE_WAY, describe, factsUsed, match, worstFirst } = shared;
