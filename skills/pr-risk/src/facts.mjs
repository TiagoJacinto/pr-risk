// Facts computed from the diff, the checks and the commits: no model judges these. Pure functions.
import { matchesAny } from "./glob.mjs";
import { LEVELS } from "./questions.mjs";

export const maxLevel = (levels) => levels.reduce((a, b) => (LEVELS.indexOf(b) > LEVELS.indexOf(a) ? b : a), "low");

const tierOfPath = (path, paths) => {
  const hits = LEVELS.filter((level) => matchesAny(path, paths[level]));
  return hits.length ? maxLevel(hits) : paths.default;
};

/** A file's impact floor: its new and its old path both count, so moving or deleting a high-risk file stays high. */
export const tierOf = (file, paths) => maxLevel([file.path, file.oldPath].filter(Boolean).map((path) => tierOfPath(path, paths)));

const count = (lines, regex) => lines.filter((line) => regex.test(line)).length;
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

function oneWayHits(files, oneWay) {
  return oneWay.flatMap((rule) =>
    files
      .filter((file) => [file.path, file.oldPath].some((path) => matchesAny(path, rule.paths)))
      .filter(
        (file) =>
          (rule.deleted && file.status === "deleted") ||
          (rule.added && file.added.some((line) => new RegExp(rule.added, "i").test(line))) ||
          (rule.removed && file.removed.some((line) => new RegExp(rule.removed, "i").test(line))),
      )
      .map((file) => ({ path: file.path, because: rule.because })),
  );
}

/** Facts from the changed files alone. */
export function diffFacts(files, settings) {
  const isTest = (file) => matchesAny(file.path, settings.tests.paths) || matchesAny(file.oldPath, settings.tests.paths);
  const isDoc = (file) => matchesAny(file.path, settings.docs.paths);
  const tests = files.filter(isTest);
  const declaration = new RegExp(settings.tests.declaration);
  const skip = new RegExp(settings.tests.skip);
  const testsRemoved = Math.max(0, sum(tests.map((f) => count(f.removed, declaration) - count(f.added, declaration))));
  const testsSkipped = Math.max(0, sum(tests.map((f) => count(f.added, skip) - count(f.removed, skip))));
  const tiers = files.map((file) => ({ path: file.path, tier: tierOf(file, settings.paths) }));
  const hits = oneWayHits(files, settings.oneWay);
  return {
    files: files.length,
    linesAdded: sum(files.map((f) => f.added.length)),
    linesRemoved: sum(files.map((f) => f.removed.length)),
    pathTier: files.length ? maxLevel(tiers.map((t) => t.tier)) : "low",
    highPaths: tiers.filter((t) => t.tier === "high").map((t) => t.path),
    mediumPaths: tiers.filter((t) => t.tier === "medium").map((t) => t.path),
    oneWay: hits.length > 0,
    oneWayHits: hits,
    testsChanged: tests.length > 0,
    sourceChanged: files.some((file) => !isTest(file) && !isDoc(file)),
    testsRemoved,
    testsSkipped,
    tamper: testsRemoved > 0 || testsSkipped > 0,
  };
}

const FAILED = new Set(["FAILURE", "ERROR", "CANCELLED", "TIMED_OUT", "ACTION_REQUIRED", "STARTUP_FAILURE", "STALE"]);
const PASSED = new Set(["SUCCESS", "NEUTRAL", "SKIPPED"]);
const stateOf = (check) => (check.__typename === "StatusContext" ? check.state : check.status === "COMPLETED" ? check.conclusion : "PENDING");

/** One state for a head's checks (`statusCheckRollup` of `gh pr view`): failure, pending, success or none. */
export function checksState(rollup = []) {
  const states = rollup.map(stateOf);
  if (!states.length) return "none";
  if (states.some((state) => FAILED.has(state))) return "failure";
  return states.every((state) => PASSED.has(state)) ? "success" : "pending";
}

/** The model families the commits' Co-Authored-By trailers name. */
export function familiesIn(commitTexts, families) {
  const names = commitTexts.flatMap((text) => [...text.matchAll(/^co-authored-by:\s*(.+?)\s*<[^>]*>\s*$/gim)].map((m) => m[1]));
  return families.filter(({ pattern }) => names.some((name) => new RegExp(pattern, "i").test(name))).map(({ family }) => family);
}

/** Facts about the pull request itself; every one is "unknown" for a local diff. */
export const pullRequestFacts = (pr) =>
  pr
    ? {
        isPullRequest: true,
        checks: checksState(pr.statusCheckRollup),
        draft: !!pr.isDraft,
        conflicts: pr.mergeable === "CONFLICTING",
        behind: pr.mergeStateStatus === "BEHIND",
      }
    : { isPullRequest: false, checks: "unknown", draft: "unknown", conflicts: "unknown", behind: "unknown" };
