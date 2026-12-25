// SPDX-License-Identifier: MPL-2.0
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";

const browserPackageFiles = new Set([
  "package-manifest.json",
  "profile/chrome/fennevia/chrome.manifest",
  "profile/chrome/fennevia/content/shell/THIRD_PARTY_NOTICES.txt",
  "program/defaults/pref/fennevia.js",
  "program/fennevia.cfg",
]);

// Only known inputs qualify for reduced checks. Release documents, tooling,
// installer changes, dependency inventories and unknown paths use every gate.
/** @param {string[]} files */
export function checkScope(files) {
  if (!files.length) return "full";
  let scope = "docs";
  for (const file of files) {
    if (
      /^(?:README(?:\.zh-Hant)?|CONTRIBUTING|SECURITY|AGENTS|installer\/README)\.md$/u.test(
        file,
      ) ||
      /^(?:docs|plans)\/.+\.md$/u.test(file)
    )
      continue;
    // A new native source or build input can appear under a browser path.
    if (
      browserPackageFiles.has(file) ||
      /^src\/.+\.(?:css|m?js|svelte|ts)$/u.test(file) ||
      /^profile\/chrome\/fennevia\/content\/.+\.(?:css|m?js)$/u.test(file) ||
      /^tests\/.+\.mjs$/u.test(file)
    ) {
      scope = "browser";
      continue;
    }
    return "full";
  }
  return scope;
}

/** @param {string | undefined} base */
function changedFiles(base) {
  if (!base || !/^[0-9a-f]{40}$/u.test(base)) return [];
  // Include deleted and renamed inputs. A shallow checkout may not contain
  // the previous tip of a multi-commit push. In that case run everything.
  const diff = spawnSync(
    "git",
    ["diff", "--no-renames", "--name-only", "-z", base, "HEAD", "--"],
    { encoding: "utf8" },
  );
  if (diff.error || diff.status !== 0) return [];
  return diff.stdout.split("\0").filter(Boolean);
}

if (import.meta.main) {
  const scope = checkScope(changedFiles(process.env.CI_BASE));
  process.stdout.write(`Selected checks: ${scope}\n`);
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, `scope=${scope}\n`);
}
