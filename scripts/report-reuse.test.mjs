import assert from "node:assert/strict";
import test from "node:test";
import { refreshReports, reuseReport } from "./report-reuse.mjs";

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

test("scheduled probes are bounded and expensive scans run one at a time, in order", async () => {
  const targets = Array.from({ length: 11 }, (_, i) => `sample/repo-${i}`);
  let checking = 0, peak = 0, scanning = 0, peakScans = 0;
  const scanned = [];
  const failed = await refreshReports(targets, {
    scheduled: true,
    async prepare(target) {
      peak = Math.max(peak, ++checking);
      await new Promise((resolve) => setImmediate(resolve));
      checking--;
      if (target === targets[4]) return;
      return async () => {
        peakScans = Math.max(peakScans, ++scanning);
        await new Promise((resolve) => setImmediate(resolve));
        scanned.push(target);
        scanning--;
      };
    },
    onFailure: assert.fail,
  });
  assert.equal(failed, 0);
  assert.equal(peak, 4);
  assert.equal(peakScans, 1);
  assert.deepEqual(scanned, targets.filter((t) => t !== targets[4]));
});

test("probe and scan failures retain their target and do not skip later work", async () => {
  const failures = [], scanned = [];
  const failed = await refreshReports(["hit", "bad-probe", "bad-scan", "ok", "last"], {
    scheduled: true,
    async prepare(target) {
      if (target === "bad-probe") throw Error("metadata");
      if (target === "hit") return;
      return async () => {
        if (target === "bad-scan") throw Error("clone");
        scanned.push(target);
      };
    },
    onFailure: (target, error) => failures.push([target, error.message]),
  });
  assert.equal(failed, 2);
  assert.deepEqual(failures, [["bad-probe", "metadata"], ["bad-scan", "clone"]]);
  assert.deepEqual(scanned, ["ok", "last"]);
});

test("manual runs and duplicate targets stay sequential", async () => {
  for (const scheduled of [false, true]) {
    const names = scheduled ? ["a", "a"] : ["a", "b"];
    const events = [];
    await refreshReports(names, {
      scheduled,
      async prepare(target) {
        events.push("check " + target);
        return async () => { events.push("scan " + target); };
      },
      onFailure: assert.fail,
    });
    assert.deepEqual(events, names.flatMap((name) => ["check " + name, "scan " + name]));
  }
});
