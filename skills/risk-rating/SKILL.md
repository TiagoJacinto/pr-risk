---
name: risk-rating
description: The shared risk rubric and scoring that choose-model, pr-risk and other skills import (danger levels, one-way steps, worst-first scoring, rules as data). Use when rating how dangerous or reversible a task or change is, or when writing a skill that scores risk.
---

# Risk rating

The single home of risk-rating logic. Skills import it; none restates or copies it.

| Module (`scripts/`) | Holds |
| --- | --- |
| `rubric.mjs` | `DANGER` (low, medium, high: the consequence of a subtle mistake) and `ONE_WAY` (whether a step can be undone) |
| `worst-first.mjs` | `worstFirst(demands, relations)`: the worst demand sets the value, the others pull it down only by their relation, so one bad demand is never averaged away |
| `conditions.mjs` | `match`, `describe`, `factsUsed`: rules as data that both decide and word themselves |

**Print the rubric** instead of restating it: `node ~/.agents/skills/risk-rating/scripts/cli.mjs rubric`.

**Import it from another skill** installed beside this one: from `<skill>/<dir>/x.mjs`, load `../../risk-rating/scripts/index.mjs`. Give the skill one `risk-rating.mjs` that does the import and fails with the install command when this skill is missing, as choose-model's and pr-risk's do.

**Change it here only**, in [TiagoJacinto/risk-skills](https://github.com/TiagoJacinto/risk-skills), then run every consumer's tests: choose-model sends `DANGER` and `ONE_WAY` word for word to its decision models.

Used by: choose-model (task need, eligibility rules, decision-model questions) and pr-risk (merge risk).
