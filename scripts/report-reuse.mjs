// Recheck every repo at least weekly, even if its source and our CLI stay put.
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;

export async function reuseReport(previous, { repo, cliVersion, generator, metadata, head, now = Date.now() }) {
  if (!previous || !cliVersion || cliVersion === "local" || previous.cliVersion !== cliVersion ||
      previous.generator !== generator || previous.repo !== repo ||
      previous.defaultBranch !== metadata.defaultBranch || !/^[a-f0-9]{40}$/.test(previous.commit) ||
      !Number.isFinite(previous.metrics?.componentCount) || !Number.isFinite(previous.driftSummary?.total) ||
      !(previous.score === null || Number.isFinite(previous.score)) || !Array.isArray(previous.samples)) return null;

  const age = now - Date.parse(previous.generatedAt);
  if (!(age >= 0 && age < MAX_AGE)) return null;
  try {
    if (await head() !== previous.commit) return null;
  } catch {
    // A failed probe should still give the normal clone and scan a chance.
    return null;
  }
  return { ...previous, ...metadata };
}

// Only overlap lightweight scheduled checks. A cache hit writes its own file
// immediately. A miss returns a deferred clone and scan for the serial loop.
export async function refreshReports(targets, { scheduled, prepare, onFailure }) {
  // An explicit list may repeat a target. Preserve sequential writes in that case.
  const width = scheduled && new Set(targets).size === targets.length ? 4 : 1;
  let failed = 0;
  for (let i = 0; i < targets.length; i += width) {
    const batch = targets.slice(i, i + width);
    const plans = await Promise.allSettled(batch.map((target) => prepare(target)));
    for (const [index, plan] of plans.entries()) {
      try {
        if (plan.status === "rejected") throw plan.reason;
        if (plan.value) await plan.value();
      } catch (error) {
        failed++;
        onFailure(batch[index], error);
      }
    }
  }
  return failed;
}
