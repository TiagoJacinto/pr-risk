---
name: pr-risk
description: Decide a pull request's merge risk and whether an agent or a person may merge it. Use when assessing the risk of merging a PR, before an agent merges one, or when asked who should merge a PR.
---

# PR risk

`pr-risk` reads facts from the diff, the checks and the commits, combines them with a judgment by a model of another family, and says who may merge: an agent, a person, or nobody yet. The rules live in its code and in the repository's `.pr-risk.json` **on the base branch**. Never restate them; print them with `pr-risk rules`.

Below, `pr-risk` means `node ~/.agents/skills/pr-risk/src/cli.mjs`. It needs the risk-rating skill installed beside it, which holds the shared rubric and scoring; if it is missing, the command says how to install it.

1. **Facts.** Run `pr-risk assess --pr <n> -R <owner/name> --format md`. Without a judgment every dimension counts as high, so the merger is a person; "Facts alone" is what the facts prove. Note `facts.authorFamilies` (run with `--format json` to see it).
2. **Judgment, by another family.** The judging model must come from a family that is not in `authorFamilies`.
   - If yours is not among them, answer the questions `pr-risk questions` prints, from the diff, the description, the linked issue and the evidence. Write the answer JSON it shows to a file.
   - If yours is among them, delegate the judgment to a model of another family: pass it the pull request URL and the output of `pr-risk questions`, and have it write that JSON.
3. **Decide.** Run `pr-risk assess --pr <n> -R <owner/name> --judgments <file> --format md`. Report or post the output as it is.
4. **Act on the merger.** `agent`: an agent may merge, if its own instructions allow merging. `person`: ask a person, quoting the reasons. `blocked`: fix the named reasons first, then assess again.

Before a pull request exists, use `--base origin/main` instead of `--pr`: it reads the local branch and the base's `.pr-risk.json`.

Never change a judgment after seeing the result in order to change the merger. Never edit `.pr-risk.json` in the same pull request you assess: the base's copy decides, by design.
