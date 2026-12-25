// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { test } from "bun:test";
import { checkScope } from "../scripts/ci-scope.mjs";

test("ordinary docs use focused checks while shipped inputs retain release gates", () => {
  const docs = [
    "README.zh-Hant.md",
    "docs/architecture.md",
    "plans/002-shell-roadmap.md",
    "installer/README.md",
  ];
  assert.equal(checkScope(docs), "docs");
  for (const input of [
    "release/INSTALL.md",
    "THIRD_PARTY_NOTICES.md",
    "docs/dependency-reviews/tauri-installer-lock-inventory.json",
    ".github/workflows/ci.yml",
    ".github/scripts/setup-bun.ps1",
    ".bun-version",
    "bun.lock",
    "bunfig.toml",
    "installer/bun.lock",
    "installer/bunfig.toml",
    "package.json",
    "installer/ui/App.svelte",
    "scripts/lib/installer/Planning.ps1",
    "tests/installer.Tests.ps1",
    "unknown",
  ]) {
    assert.equal(checkScope([...docs, input]), "full", input);
  }
  assert.equal(checkScope([]), "full");
});

test("browser changes keep package contracts without rebuilding an unchanged GUI", () => {
  const browser = [
    "docs/current-status.md",
    "src/shell/App.svelte",
    "profile/chrome/fennevia/content/shell/ShellApp.js",
    "package-manifest.json",
    "tests/edge-surfaces.test.mjs",
  ];
  assert.equal(checkScope(browser), "browser");
  assert.equal(checkScope([...browser, "installer/Cargo.lock"]), "full");
  assert.equal(checkScope(["scripts/ci-scope.mjs", "docs/moved.md"]), "full");
});
