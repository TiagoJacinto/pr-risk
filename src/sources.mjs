// Reads a pull request through `gh`, or a local branch through `git`. The repository's `.pr-risk.json` is read from the
// BASE, never the head, so a change cannot loosen the rules that judge it.
import { execFileSync } from "node:child_process";
import { parseUnifiedDiff } from "./diff.mjs";
import { diffFacts, familiesIn, pullRequestFacts } from "./facts.mjs";

const run = (command, args, options = {}) =>
  execFileSync(command, args, { encoding: "utf8", maxBuffer: 512 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"], ...options });
const tryRun = (command, args, options) => {
  try {
    return run(command, args, options);
  } catch {
    return null;
  }
};

const VIEW_FIELDS = "number,url,title,baseRefName,headRefOid,isDraft,mergeable,mergeStateStatus,statusCheckRollup,commits,files";

/** A pull request's view, files and commit messages. `repo` is owner/name, or null for the current repository. */
export function readPullRequest(number, repo) {
  const where = repo ? ["-R", repo] : [];
  const pr = JSON.parse(run("gh", ["pr", "view", String(number), ...where, "--json", VIEW_FIELDS]));
  const diff = tryRun("gh", ["pr", "diff", String(number), ...where]);
  const files =
    diff == null ? pr.files.map((f) => ({ path: f.path, oldPath: f.path, status: "modified", added: [], removed: [] })) : parseUnifiedDiff(diff);
  const [, owner, name] = pr.url.match(/github\.com\/([^/]+)\/([^/]+)\/pull\//) ?? [];
  return { pr, files, diffMissing: diff == null, commitTexts: pr.commits.map((c) => `${c.messageHeadline}\n\n${c.messageBody}`), repo: `${owner}/${name}` };
}

/** `.pr-risk.json` on the pull request's base branch, or null. */
export function baseSettingsOfPullRequest({ pr, repo }) {
  const text = tryRun("gh", ["api", "-H", "Accept: application/vnd.github.raw", `repos/${repo}/contents/.pr-risk.json?ref=${encodeURIComponent(pr.baseRefName)}`]);
  return text == null ? null : JSON.parse(text);
}

/** The local branch against `base`: the diff from their merge base, and the commits since. */
export function readLocal(base, cwd = process.cwd()) {
  const diff = run("git", ["diff", "--no-color", "--no-ext-diff", `${base}...HEAD`], { cwd });
  const log = run("git", ["log", "--format=%B%x00", `${base}..HEAD`], { cwd });
  return { pr: null, files: parseUnifiedDiff(diff), diffMissing: false, commitTexts: log.split("\0").filter((t) => t.trim()) };
}

/** `.pr-risk.json` as committed on `base`, or null. */
export function baseSettingsOfLocal(base, cwd = process.cwd()) {
  const text = tryRun("git", ["show", `${base}:.pr-risk.json`], { cwd });
  return text == null ? null : JSON.parse(text);
}

/** Every fact about a change read by `readPullRequest` or `readLocal`. */
export const factsOf = (change, settings) => ({
  ...diffFacts(change.files, settings),
  ...pullRequestFacts(change.pr),
  diffMissing: change.diffMissing,
  authorFamilies: familiesIn(change.commitTexts, settings.families),
});
