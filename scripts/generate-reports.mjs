#!/usr/bin/env node
/**
 * Public drift reports: run the Buoy CLI against well-known open-source
 * frontends and write one JSON per repo into src/data/reports/. The site
 * builds /reports/<owner>/<repo> from those files.
 *
 *   node scripts/generate-reports.mjs [owner/repo ...]   (default: REPOS below)
 *   BUOY_BIN=/path/to/bin.js to use a local CLI build instead of the latest
 *   published one (installed once per run, outside the scanned repos).
 *   REPORT_TIMEOUT_MS caps each CLI call (default 15 min) so one huge repo
 *   cannot stall a scheduled run; a repo that times out keeps its last report.
 *   Scheduled refreshes can reuse a verified, unchanged scan for up to a week.
 *   Manual runs always rescan.
 */
import { isLocalInstallFailure } from "./install-retry.mjs";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { refreshReports, reuseReport } from "./report-reuse.mjs";

const run = promisify(execFile);
const TIMEOUT_MS = Number(process.env.REPORT_TIMEOUT_MS || 15 * 60 * 1000);
const OUT_DIR = new URL("../src/data/reports/", import.meta.url);
const generator = createHash("sha256").update(await readFile(new URL(import.meta.url))).digest("hex");
// Install the CLI once, outside the scanned repos. `npx` run inside a repo
// applies that repo's npm settings: Ghost pins an exact Node version in
// devEngines, and npx refused to start on the runner's newer patch release.
async function resolveBuoy() {
  if (process.env.BUOY_BIN) return { bin: process.env.BUOY_BIN, version: "local" };
  const prefix = await mkdtemp(join(tmpdir(), "buoy-cli-"));
  // Right after a release the registry can list a version before its
  // tarball is downloadable (E404), so retry before giving up on the run.
  for (let attempt = 1; ; attempt++) {
    try {
      await run("npm", ["install", "--prefix", prefix, "--no-audit", "--no-fund", "--ignore-scripts", "@buoy-design/cli@latest"], { maxBuffer: 64 * 1024 * 1024 });
      break;
    } catch (error) {
      if (attempt >= 5 || isLocalInstallFailure(error)) throw error;
      console.error(`CLI install failed (attempt ${attempt}/5), retrying in 60s`);
      await new Promise((resolve) => setTimeout(resolve, 60_000));
    }
  }
  const pkg = JSON.parse(await readFile(join(prefix, "node_modules/@buoy-design/cli/package.json"), "utf8"));
  return { bin: join(prefix, "node_modules/@buoy-design/cli/dist/bin.js"), version: pkg.version };
}
const CLI = await resolveBuoy();
const BUOY = ["node", [CLI.bin]];

// Product codebases people know, not component libraries (those score high and prove little).
const REPOS = [
  "calcom/cal.com", "supabase/supabase", "dubinc/dub", "novuhq/novu", "midday-ai/midday",
  "twentyhq/twenty", "formbricks/formbricks", "documenso/documenso", "makeplane/plane",
  "hoppscotch/hoppscotch", "excalidraw/excalidraw", "plausible/analytics", "umami-software/umami",
  "outline/outline", "n8n-io/n8n", "TryGhost/Ghost", "posthog/posthog", "langfuse/langfuse",
  "triggerdotdev/trigger.dev", "unkeyed/unkey", "vercel/next.js", "shadcn-ui/ui",
  // Added 2026-11-09 to reach 100 (public product codebases with a UI, 3k+ stars).
  "AppFlowy-IO/AppFlowy", "ChatGPTNextWeb/NextChat", "Dokploy/dokploy", "Kong/insomnia",
  "LibreChat-AI/LibreChat", "OpenCut-app/OpenCut", "OpenHands/OpenHands", "Openpanel-dev/openpanel",
  "SigNoz/signoz", "Stirling-Tools/Stirling-PDF", "TabbyML/tabby", "TandoorRecipes/recipes",
  "actualbudget/actual", "baptisteArno/typebot.io", "baserow/baserow", "bluesky-social/social-app",
  "chatwoot/chatwoot", "cinnyapp/cinny", "cline/cline", "coollabsio/coolify",
  "directus/directus", "drawdb-io/drawdb", "element-hq/element-web", "erxes/erxes",
  "ever-co/ever-gauzy", "firefly-iii/firefly-iii", "formkit/formkit", "frappe/crm",
  "frappe/helpdesk", "gethomepage/homepage", "getumbrel/umbrel", "gitroomhq/postiz-app",
  "glanceapp/glance", "gristlabs/grist-core", "hcengineering/platform", "hedgedoc/hedgedoc",
  "heyform/heyform", "highlight/highlight", "homarr-labs/homarr", "immich-app/immich",
  "ixartz/SaaS-Boilerplate", "jellyfin/jellyfin-web", "kanboard/kanboard", "karakeep-app/karakeep",
  "knadh/listmonk", "laurent22/joplin", "linkwarden/linkwarden", "lobehub/lobehub",
  "logseq/logseq", "logto-io/logto", "louislam/uptime-kuma", "mastodon/mastodon",
  "mckaywrigley/chatbot-ui", "mealie-recipes/mealie", "mermaid-js/mermaid-live-editor", "mickasmt/next-saas-stripe-starter",
  "misskey-dev/misskey", "monicahq/monica", "nextjs/saas-starter", "open-webui/open-webui",
  "openreplay/openreplay", "openstatusHQ/openstatus", "paperless-ngx/paperless-ngx", "papermark/papermark",
  "payloadcms/payload", "penpot/penpot", "plankanban/planka", "redwoodjs/graphql",
  "shadcn-ui/taxonomy", "teableio/teable", "toeverything/AFFiNE", "usebruno/bruno",
  "usememos/memos", "vercel/chatbot", "vercel/platforms", "windmill-labs/windmill",
  "xyflow/xyflow", "zitadel/zitadel",
];

async function buoy(cwd, args) {
  const [cmd, base] = BUOY;
  const { stdout } = await run(cmd, [...base, ...args], { cwd, maxBuffer: 256 * 1024 * 1024, timeout: TIMEOUT_MS, killSignal: "SIGKILL", env: { ...process.env, BUOY_TELEMETRY: "0", CI: "1" } });
  return JSON.parse(stdout);
}

async function gh(path) {
  const { stdout } = await run("gh", ["api", path]);
  return JSON.parse(stdout);
}

function topValues(drifts, kind) {
  // hardcoded-value drifts list "prop: value (line N)" per affected file; count the values.
  const counts = new Map();
  for (const d of drifts) {
    if (d.type !== "hardcoded-value") continue;
    // Component findings carry the kind in their id; stylesheet findings label each entry ("colour: #fff (line 3)").
    const label = kind === "color" ? /^(colour|color)\s*:/i : /^spacing\s*:/i;
    const byId = String(d.id).endsWith(`:${kind}`);
    for (const entry of d.details?.affectedFiles ?? []) {
      if (!byId && !label.test(entry)) continue;
      // Tailwind entries: "hover:bg-[#1B2334] (line 3)"; component styles: "color: #333 (line 3)"
      const tw = /\[([^\]]+)\]\s*\(line/.exec(entry);
      const m = tw ?? /:\s*(.+?)\s*\(line \d+\)\s*$/.exec(entry);
      if (!m) continue;
      const v = (tw ? m[1].replace(/_/g, " ") : m[1]).trim();
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([value, count]) => ({ value, count }));
}

function worstFiles(drifts) {
  const counts = new Map();
  for (const d of drifts) {
    if (d.type !== "hardcoded-value") continue;
    const file = d.source?.location?.split(":")[0];
    if (!file) continue;
    counts.set(file, (counts.get(file) ?? 0) + (d.details?.affectedFiles?.length ?? 1));
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([file, count]) => ({ file, count }));
}

function samples(drifts) {
  return drifts
    .filter((d) => d.type === "hardcoded-value" && d.details?.affectedFiles?.length)
    .slice(0, 12)
    .map((d) => ({
      component: d.source.entityName,
      location: d.source.location,
      entries: d.details.affectedFiles.slice(0, 3),
    }));
}

async function prepareReport(fullName) {
  const [owner, name] = fullName.split("/");
  const meta = await gh(`repos/${fullName}`);
  const metadata = {
    description: meta.description, stars: meta.stargazers_count, homepage: meta.homepage,
    language: meta.language, defaultBranch: meta.default_branch,
  };
  const output = new URL(`${owner}__${name}.json`, OUT_DIR);
  const remote = `https://github.com/${fullName}.git`;
  if (process.env.GITHUB_EVENT_NAME === "schedule") {
    let previous;
    try {
      previous = JSON.parse(await readFile(output, "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
    }
    const reused = await reuseReport(previous, {
      repo: fullName, cliVersion: CLI.version, generator, metadata,
      head: async () => {
        const ref = `refs/heads/${meta.default_branch}`;
        const { stdout } = await run("git", ["ls-remote", "--refs", remote, ref], {
          timeout: Math.min(TIMEOUT_MS, 30_000),
        });
        const [sha, found, extra] = stdout.trim().split("\t");
        return found === ref && extra === undefined ? sha : null;
      },
    });
    if (reused) {
      await writeFile(output, JSON.stringify(reused, null, 2) + "\n");
      console.log(`${fullName}: reused scan of ${reused.commit} from ${reused.generatedAt}`);
      return;
    }
  }
  return () => scanReport({ fullName, owner, name, metadata, remote, output });
}

async function scanReport({ fullName, owner, name, metadata, remote, output }) {
  const dir = await mkdtemp(join(tmpdir(), "buoy-report-"));
  const started = Date.now();
  try {
    await run("git", ["clone", "--depth", "1", "--branch", metadata.defaultBranch, "--single-branch", remote, dir], { maxBuffer: 64 * 1024 * 1024, timeout: TIMEOUT_MS });
    const sha = (await run("git", ["rev-parse", "HEAD"], { cwd: dir })).stdout.trim();
    const health = await buoy(dir, ["show", "health", "--json"]);
    let drift = { drifts: [], summary: { total: 0, critical: 0, warning: 0, info: 0 } };
    try {
      drift = await buoy(dir, ["drift", "check", "--json", "--fail-on", "none"]);
    } catch (error) {
      // drift check exits 1 when it finds drift; the JSON is still on stdout.
      if (error.stdout) drift = JSON.parse(error.stdout);
      else throw error;
    }
    const byType = {};
    for (const d of drift.drifts) byType[d.type] = (byType[d.type] ?? 0) + 1;
    const out = {
      repo: fullName, owner, name,
      ...metadata, commit: sha, generator,
      generatedAt: new Date().toISOString(),
      cliVersion: CLI.version,
      score: health.score, tier: health.tier, pillars: health.pillars, metrics: health.metrics, suggestions: health.suggestions,
      pathTo100: health.pathTo100 ?? null,
      // Values the code marks as deliberate (CLI 0.8.6+): not counted, shown with the reason.
      noted: drift.noted ? {
        count: drift.noted.count,
        byKind: drift.noted.byKind,
        samples: [...drift.noted.items].sort((a, b) => (a.kind === "optical-nudge") - (b.kind === "optical-nudge")).slice(0, 6),
      } : null,
      driftSummary: drift.summary, driftByType: byType,
      topColors: topValues(drift.drifts, "color"),
      topSpacing: topValues(drift.drifts, "spacing"),
      worstFiles: worstFiles(drift.drifts),
      samples: samples(drift.drifts),
      scanSeconds: Math.round((Date.now() - started) / 1000),
    };
    await writeFile(output, JSON.stringify(out, null, 2) + "\n");
    console.log(`${fullName}: score ${out.score} (${out.tier}), ${out.metrics.hardcodedValueCount} hardcoded, ${out.scanSeconds}s`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const targets = process.argv.slice(2).length ? process.argv.slice(2) : REPOS;
const failed = await refreshReports(targets, {
  scheduled: process.env.GITHUB_EVENT_NAME === "schedule",
  prepare: prepareReport,
  onFailure(fullName, error) {
    const reason = error.killed ? `timed out after ${Math.round(TIMEOUT_MS / 60000)} min` : error.message?.split("\n")[0];
    console.error(`${fullName}: FAILED ${reason}`);
    // The first line is only "Command failed: <cmd>"; the cause is in stderr.
    const detail = String(error.stderr ?? "").trim().split("\n").filter((line) => !line.startsWith("npm warn")).slice(-15);
    if (!error.killed && detail.length) console.error(detail.map((line) => `  ${line}`).join("\n"));
  },
});
console.log(`${targets.length - failed}/${targets.length} reports refreshed`);
// Only fail the job when nothing worked; a few slow repos are normal.
if (failed === targets.length) process.exit(1);
