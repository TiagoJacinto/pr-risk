# pr-risk

Decides a pull request's merge risk (low, medium, high) and who may merge it: an agent, a person, or nobody yet. One copy of the logic, used as a skill, a command, a library and a GitHub Action.

## How it decides

1. **Facts**, computed from the diff, the checks and the commits, with no model involved:
   - the risk tier of every changed path;
   - one-way steps, such as a destructive schema change;
   - removed or skipped tests;
   - whether code changed without a test;
   - the check state;
   - draft, conflict or stale head;
   - the authors' model families, from `Co-Authored-By` trailers.
2. **A judgment** by a model of another family, rating five dimensions: impact, rollback, verification, detection and alignment. `pr-risk questions` prints the only copy of the questions.
3. **Floors.** Facts set a minimum level for a dimension. A judgment can raise a dimension but never lower it below its floor.
4. **Worst first, not an average.** The worst dimension sets the score, and the other dimensions pull it down only slightly. A one-way step therefore stays high risk however small and well tested the change is.
5. **Merge rules.** Each rule is a condition with an outcome. The most restrictive outcome among the matching rules and the risk decides the merger. Failing checks block. Removed tests, a one-way step, or a reviewer from the authors' family send the change to a person.

`pr-risk rules` prints the active floors and rules in words, generated from the same data the code uses.

The design follows two skills:
- [merge-risk](https://skills.sh/warpdotdev/common-skills/merge-risk) for the categories;
- choose-model for worst-first scoring, rules as data, ratings split between facts and judgment, and treating unknowns as risky.

## Use

| Where | How |
| --- | --- |
| Agents (skill) | `npx skills add TiagoJacinto/pr-risk -g`, then follow [SKILL.md](SKILL.md) |
| Command | `node src/cli.mjs assess --pr 123 -R owner/name [--judgments j.json] [--format md]`, or `--base origin/main` for a local branch |
| Library | `bun add github:TiagoJacinto/pr-risk#v0.1.0`, then `import { assess, settingsFrom } from "pr-risk"` |
| GitHub Action | `uses: TiagoJacinto/pr-risk@v0.1.0` in a `pull_request` workflow; outputs `risk` and `merger` |

**Private repository.** Workflows, Docker builds and other accounts' repositories can't fetch it without a token. In particular, the GitHub Action works only for repositories that this repository allows under Settings → Actions → Access.

## Settings

A repository's `.pr-risk.json` replaces any top-level key of [`DEFAULTS`](src/config.mjs). It is always read from the **base** branch, never from the head, so a pull request cannot loosen its own gate.

| Key | What it sets |
| --- | --- |
| `paths` | Globs per level. A path takes the highest level of any glob it matches, so a broad glob at a higher level overrides a narrow one at a lower level. Unlisted paths get `default`, which is `high` by default |
| `oneWay` | Rules that mark a one-way step |
| `tests` | Which paths are tests, and how test declarations and skips look |
| `agentClears` | The highest risk an agent may merge |
| `floors` | Fact conditions that set a dimension's minimum level |
| `rules` | Fact conditions that set the merger |
| `levels`, `thresholds`, `relations` | The scoring |

[examples/prumod-factories.pr-risk.json](examples/prumod-factories.pr-risk.json) is a draft for prumod/factories.

## Calibrate

The scoring numbers are starting guesses. To tune them:
1. Record each assessment.
2. Seven days after each merge, record the outcome: a revert, an incident, or a follow-up fix.
3. Change `relations` and `thresholds` until high-risk verdicts predict bad outcomes and low-risk verdicts don't.

## Develop

`npm test` runs the tests on Node 22 or later. There are no dependencies.
