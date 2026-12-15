// Glob patterns over "/"-separated paths: `**/` any number of directories, `**` anything, `*` anything within one
// segment, `?` one character within a segment, `{a,b}` alternatives (each may hold a glob). Everything else is literal.

const TOKEN = /\*\*\/|\*\*|\*|\?|\{[^{}]*\}|[^*?{]+|\{/g;
const literal = (text) => text.replace(/[.+^$()|[\]\\{}]/g, "\\$&");

const source = (glob) =>
  (glob.match(TOKEN) ?? [])
    .map((token) => {
      if (token === "**/") return "(?:.*/)?";
      if (token === "**") return ".*";
      if (token === "*") return "[^/]*";
      if (token === "?") return "[^/]";
      if (token.length > 2 && token.startsWith("{") && token.endsWith("}"))
        return `(?:${token.slice(1, -1).split(",").map(source).join("|")})`;
      return literal(token);
    })
    .join("");

export const globToRegExp = (glob) => new RegExp(`^${source(glob)}$`);

/** True when `path` matches at least one of `globs`. */
export const matchesAny = (path, globs = []) => globs.some((glob) => globToRegExp(glob).test(path));
