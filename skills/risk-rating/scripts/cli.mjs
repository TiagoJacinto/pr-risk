#!/usr/bin/env node
// node cli.mjs rubric   prints the danger levels and the one-way definition
import { rubricMarkdown } from "./rubric.mjs";

if (process.argv[2] !== "rubric") {
  console.log("usage: node cli.mjs rubric");
  process.exit(process.argv[2] ? 2 : 0);
}
console.log(rubricMarkdown());
