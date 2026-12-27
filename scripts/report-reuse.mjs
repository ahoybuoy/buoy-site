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
