// Markdown for a pull request comment or a reply, in merge-risk's layout.
import { DIMENSIONS } from "./questions.mjs";

const MARK = { low: "✅", medium: "👀", high: "⚠️" };
const MERGER = { agent: "an agent may merge", person: "a person merges", blocked: "blocked: nobody merges yet" };

export function toMarkdown(result) {
  const reasons = result.reasons.map((r) => `- **${r.outcome}:** ${r.because}`);
  const rows = DIMENSIONS.map((name) => {
    const d = result.dimensions[name];
    return `| ${name} | ${MARK[d.level]} ${d.level} | ${d.from} | ${d.why.replace(/\|/g, "\\|").replace(/\n/g, " ")} |`;
  });
  const f = result.facts;
  const paths = [
    ...(f.highPaths?.length ? [`High-risk paths: ${f.highPaths.map((p) => `\`${p}\``).join(", ")}`] : []),
    ...(f.oneWayHits?.length ? [`One-way: ${f.oneWayHits.map((h) => `\`${h.path}\` (${h.because})`).join(", ")}`] : []),
  ];
  return [
    `**Merge risk: ${result.risk}**, decided by ${result.decidedBy}. **Merger:** ${MERGER[result.merger]}.`,
    "",
    "| Dimension | Level | From | Why |",
    "| --- | --- | --- | --- |",
    ...rows,
    "",
    ...(reasons.length ? ["Why this merger:", ...reasons, ""] : []),
    ...paths.map((line) => `${line}  `),
    `Facts: ${f.files} files, +${f.linesAdded}/−${f.linesRemoved}, checks ${f.checks}, tests ${f.testsChanged ? "changed" : "unchanged"}${f.authorFamilies?.length ? `, authors ${f.authorFamilies.join(", ")}` : ""}${result.reviewer ? `, judged by ${result.reviewer.model} (${result.reviewer.family})` : ""}. Facts alone: ${result.floor.risk}.`,
  ].join("\n");
}
