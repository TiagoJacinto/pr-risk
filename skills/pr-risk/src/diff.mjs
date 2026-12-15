// Parses the unified diff `git diff` and `gh pr diff` print into one entry per file:
// { path, oldPath, status: added | deleted | renamed | modified | binary, added: [lines], removed: [lines] }.
// Paths that git quotes (unusual characters) are kept as git prints them.

const stripSide = (path) => (path == null || path === "/dev/null" ? null : path.replace(/\t.*$/, "").replace(/^[ab]\//, ""));

function parseFile(chunk) {
  const lines = chunk.split("\n");
  const firstHunk = lines.findIndex((line) => line.startsWith("@@"));
  const header = firstHunk < 0 ? lines : lines.slice(0, firstHunk);
  const body = firstHunk < 0 ? [] : lines.slice(firstHunk);
  const field = (prefix) => header.find((line) => line.startsWith(prefix))?.slice(prefix.length);
  const [, gitOld, gitNew] = header[0].match(/^a\/(.*) b\/(.*)$/) ?? [];
  const has = (prefix) => header.some((line) => line.startsWith(prefix));

  const oldPath = field("rename from ") ?? (field("--- ") == null ? gitOld : stripSide(field("--- ")));
  const newPath = field("rename to ") ?? (field("+++ ") == null ? gitNew : stripSide(field("+++ ")));
  const status = has("new file mode")
    ? "added"
    : has("deleted file mode")
      ? "deleted"
      : has("rename from ")
        ? "renamed"
        : has("Binary files ")
          ? "binary"
          : "modified";
  return {
    path: newPath ?? oldPath,
    oldPath: oldPath ?? newPath,
    status,
    added: body.filter((line) => line.startsWith("+")).map((line) => line.slice(1)),
    removed: body.filter((line) => line.startsWith("-")).map((line) => line.slice(1)),
  };
}

export const parseUnifiedDiff = (text) =>
  text
    .split(/^diff --git /m)
    .slice(1)
    .map(parseFile);
