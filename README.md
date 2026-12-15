# risk-skills

The skills in this repository rate risk for agents. All risk-rating logic lives in one place, and every other skill imports it from there.

| Skill | What it is |
| --- | --- |
| [risk-rating](skills/risk-rating/SKILL.md) | **The shared core.** It holds the rubric (`DANGER` levels and `ONE_WAY`), `worstFirst` scoring, and rules as data (`match` / `describe`). It is the only copy of each. |
| [pr-risk](skills/pr-risk/SKILL.md) | A pull request's merge risk, and whether an agent or a person may merge it. It is built on risk-rating. |

choose-model also imports risk-rating, for its task need, its eligibility rules and the danger and one-way questions it sends to its decision models.

## Install

```bash
npx skills add TiagoJacinto/risk-skills -g --skill risk-rating --skill pr-risk
```

A skill that imports risk-rating needs it installed in the same skills folder: risk-rating loads from `../../risk-rating/scripts/` relative to the importing file. Skills have no dependency mechanism, so each consumer imports `../../risk-rating/scripts/index.mjs` directly, as [pr-risk's assess.mjs](skills/pr-risk/src/assess.mjs) does. When risk-rating is missing, Node reports that path as not found: install it with the command above.

## Other uses

| Where | How |
| --- | --- |
| Library | `bun add github:TiagoJacinto/risk-skills#v0.2.0`, then `import { worstFirst } from "risk-skills/risk-rating"` or `import { assess } from "risk-skills/pr-risk"` |
| GitHub Action | `uses: TiagoJacinto/risk-skills@v0.2.0` in a `pull_request` workflow. It runs pr-risk and outputs `risk` and `merger` |

## Change the shared core

Change risk-rating here only. Then run this repository's tests (`npm test`) and those of every consumer, choose-model included: `node --test ~/.agents/skills/choose-model/scripts/*.test.mjs`.

choose-model sends `DANGER` and `ONE_WAY` word for word to its decision models. If those texts change, re-run its decision-model evaluation.

There are no dependencies. The tests run on Node 22 or later.
