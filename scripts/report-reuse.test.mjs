import assert from "node:assert/strict";
import test from "node:test";
import { reuseReport } from "./report-reuse.mjs";

const now = Date.UTC(2026, 11, 27);
const day = 86_400_000;
const previous = {
  repo: "example/site", owner: "example", name: "site",
  defaultBranch: "release/site", commit: "c".repeat(40),
  cliVersion: "0.8.28", generator: "abc",
  generatedAt: new Date(now - day).toISOString(), scanSeconds: 54,
  stars: 9, description: "Old description", score: null, tier: "unscored",
  metrics: { componentCount: 0 }, driftSummary: { total: 0 }, samples: [],
};
const request = {
  repo: previous.repo, cliVersion: previous.cliVersion, generator: previous.generator,
  metadata: { defaultBranch: previous.defaultBranch, stars: 12, description: "Updated" },
  now, head: async () => previous.commit,
};

test("an unchanged scan keeps its original date and findings but refreshes metadata", async () => {
  const result = await reuseReport(previous, request);
  assert.deepEqual(result, { ...previous, ...request.metadata });
  assert.equal(previous.stars, 9);
});

test("missing, stale, mismatched or local inputs skip the remote lookup", async () => {
  let probes = 0;
  const check = (report, changes = {}) => reuseReport(report, {
    ...request, ...changes, head: async () => { probes++; return previous.commit; },
  });
  assert.equal(await check(null), null);
  for (const changes of [
    { repo: "other/site" }, { defaultBranch: "main" }, { cliVersion: "0.8.27" },
    { generator: undefined }, { generator: "new" }, { commit: "invalid" },
    { generatedAt: "bad" }, { generatedAt: new Date(now + 1).toISOString() },
    { generatedAt: new Date(now - 7 * day).toISOString() },
    { metrics: undefined }, { driftSummary: undefined }, { driftSummary: {} },
    { metrics: {} }, { score: undefined }, { samples: "invalid" },
  ]) {
    assert.equal(await check({ ...previous, ...changes }), null, JSON.stringify(changes));
  }
  assert.equal(await check({ ...previous, cliVersion: "local" }, { cliVersion: "local" }), null);
  assert.equal(probes, 0);
});

test("a moved branch, ambiguous result or failed probe runs the normal scan", async () => {
  for (const head of [
    async () => "d".repeat(40), async () => null, async () => { throw Error("offline"); },
  ]) {
    assert.equal(await reuseReport(previous, { ...request, head }), null);
  }
});
