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

// These still require full Windows CI. The inventories are generated reports,
// not Cargo inputs. Keep native build scripts and unknown paths out of this set.
const frontendTools = new Set([
  ".bun-version",
  "biome.json",
  "bun.lock",
  "bunfig.toml",
  "package.json",
  "svelte.config.js",
  "tsconfig.json",
  "tsconfig.tools.json",
  "vite.config.ts",
  "vite.firefox.config.ts",
  "scripts/audit-frontend-dependencies.mjs",
  "scripts/build-firefox-bridge.mjs",
  "scripts/build-frontend.mjs",
  "scripts/bun-dependencies.mjs",
  "scripts/check-coverage.mjs",
  "scripts/sync-package-manifest.mjs",
  "installer/.prettierrc.json",
  "installer/bun.lock",
  "installer/bunfig.toml",
  "installer/index.html",
  "installer/package.json",
  "installer/svelte.config.js",
  "installer/tsconfig.json",
  "installer/vite.config.ts",
  "installer/tests/requests.test.mjs",
  "docs/dependency-reviews/bun-optional-licenses.json",
  "docs/dependency-reviews/frontend-toolchain-lock-inventory.json",
  "docs/dependency-reviews/tauri-installer-lock-inventory.json",
]);

/** @param {string[]} files */
export function selectChecks(files) {
  if (!files.length) return { scope: "full", rustCodeQL: true };
  let scope = "docs";
  for (const file of files) {
    if (
      /^(?:README(?:\.zh-Hant)?|CONTRIBUTING|SECURITY|AGENTS|installer\/README)\.md$/u.test(
        file,
      ) ||
      /^(?:docs|plans)\/.+\.md$/u.test(file)
    )
      continue;
    const uiSource =
      /^(?:src|installer\/ui)\/.+\.(?:css|m?js|svelte|ts)$/u.test(file);
    if (
      frontendTools.has(file) ||
      (uiSource && file.startsWith("installer/"))
    ) {
      scope = "full";
      continue;
    }
    if (
      browserPackageFiles.has(file) ||
      uiSource ||
      /^profile\/chrome\/fennevia\/content\/.+\.(?:css|m?js)$/u.test(file) ||
      /^tests\/.+\.mjs$/u.test(file)
    ) {
      if (scope === "docs") scope = "browser";
      continue;
    }
    return { scope: "full", rustCodeQL: true };
  }
  return { scope, rustCodeQL: false };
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
  const { scope, rustCodeQL } = selectChecks(changedFiles(process.env.CI_BASE));
  const output = `scope=${scope}\nrust_codeql=${rustCodeQL}\n`;
  process.stdout.write(output);
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, output);
}
