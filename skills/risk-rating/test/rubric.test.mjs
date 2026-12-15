import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { DANGER, LEVELS, ONE_WAY } from "../scripts/rubric.mjs";

test("every level has a danger text, and one-way has both answers", () => {
  assert.deepEqual(Object.keys(DANGER), LEVELS);
  assert.deepEqual(Object.keys(ONE_WAY), ["true", "false"]);
});

test("the command prints the rubric", () => {
  const cli = fileURLToPath(new URL("../scripts/cli.mjs", import.meta.url));
  const out = execFileSync("node", [cli, "rubric"], { encoding: "utf8" });

  assert.match(out, /\*\*high:\*\* Data loss/);
  assert.match(out, /\*\*one-way:\*\* At least one step/);
});
