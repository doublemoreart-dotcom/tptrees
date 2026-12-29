import { mkdir, writeFile } from "node:fs/promises";
import { basename, dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const siteRoot = resolve(scriptDir, "..");
const [
  outputArg,
  bundleArg,
  releaseSha256,
  sourceCommit,
  sourceBranch,
  dirtyArg,
  releaseStatusArg,
  bundleSha256,
  bundleSizeArg,
] = process.argv.slice(2);

if (!outputArg || !bundleArg || !releaseSha256 || !sourceCommit || !releaseStatusArg || !bundleSha256 || !bundleSizeArg) {
  throw new Error(
    "Usage: write-release-handoff.mjs <output> <bundle> <release> <commit> <branch> <dirty> <status> <bundle-sha256> <bundle-size>",
  );
}

const output = resolve(outputArg);
const bundle = resolve(bundleArg);
const workingTreeDirty = dirtyArg === "true";
if (!new Set(["candidate", "source-ready"]).has(releaseStatusArg)) {
  throw new Error(`Invalid release status: ${releaseStatusArg}`);
}
if (releaseStatusArg === "source-ready" && workingTreeDirty) {
  throw new Error("A source-ready handoff requires a clean TP Trees worktree");
}
const handoff = {
  schemaVersion: 3,
  generatedAt: new Date().toISOString(),
  source: {
    repository: "doublemoreart-dotcom/tptrees",
    branch: sourceBranch || "detached",
    commit: sourceCommit,
    releaseSha256,
    workingTreeDirty,
  },
  releaseStatus: releaseStatusArg,
  artifact: {
    bundle: relative(siteRoot, bundle).replaceAll("\\", "/"),
    filename: basename(bundle),
    sha256: bundleSha256,
    sizeBytes: Number(bundleSizeArg),
    destinationPath: "tptrees/",
  },
  publication: {
    repository: "doublemoreart-dotcom/tptrees",
    branch: "main",
    method: "github-pages",
    url: "https://dinopeng.com/tptrees/",
    mainUpdatesLiveSite: true,
    authorizationRequired: true,
    nextAction: releaseStatusArg === "source-ready"
      ? "This source commit is on main. Wait for GitHub Pages to finish, then run release-site.sh verify."
      : "Candidate only. This version is not published; merging or pushing it to main updates the live site and requires explicit authorization.",
  },
};

await mkdir(dirname(output), { recursive: true });
await writeFile(output, `${JSON.stringify(handoff, null, 2)}\n`);
console.log(`handoff: ${relative(siteRoot, output)}`);
