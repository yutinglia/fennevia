// SPDX-License-Identifier: MPL-2.0
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";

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
    if (
      !/^(?:src\/|profile\/chrome\/fennevia\/|program\/|package-manifest\.json$|tests\/.+\.mjs$)/u.test(
        file,
      )
    )
      return "full";
    scope = "browser";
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
  return diff.status === 0 ? diff.stdout.split("\0").filter(Boolean) : [];
}

if (import.meta.main) {
  const scope = checkScope(changedFiles(process.env.CI_BASE));
  process.stdout.write(`Selected checks: ${scope}\n`);
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, `scope=${scope}\n`);
}
