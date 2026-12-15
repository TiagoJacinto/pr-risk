// The example settings load, and their one-way rules tell a destructive schema change from an ordinary query.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { settingsFrom } from "../src/config.mjs";
import { diffFacts } from "../src/facts.mjs";

const factories = settingsFrom(JSON.parse(readFileSync(new URL("../examples/prumod-factories.pr-risk.json", import.meta.url), "utf8")));
const dbChange = (line) => diffFacts([{ path: "apps/backend/src/db.ts", oldPath: "apps/backend/src/db.ts", status: "modified", added: [line], removed: [] }], factories);

test("prumod/factories: dropping a table or column in db.ts is one-way", () => {
  assert.equal(dbChange("ALTER TABLE runs DROP COLUMN note;").oneWay, true);
  assert.equal(dbChange("DROP TABLE IF EXISTS dashboard_chat;").oneWay, true);
});

test("prumod/factories: rebuilding a constraint or a DELETE query in db.ts is not one-way", () => {
  assert.equal(dbChange("ALTER TABLE events DROP CONSTRAINT IF EXISTS events_kind_check;").oneWay, false);
  assert.equal(dbChange('await this.q("DELETE FROM session_snapshot_releases WHERE snapshot_id = $1", id);').oneWay, false);
});

test("prumod/factories: the dashboard UI is low risk, the redactor high, an unlisted path high", () => {
  const tier = (path) => diffFacts([{ path, oldPath: path, status: "modified", added: [], removed: [] }], factories).pathTier;

  assert.deepEqual(
    ["apps/browser/src/routes/index.tsx", "apps/backend/src/redact.ts", "somewhere/new.ts"].map(tier),
    ["low", "high", "high"],
  );
});
