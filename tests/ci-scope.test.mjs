// SPDX-License-Identifier: MPL-2.0

import { test } from "bun:test";
import assert from "node:assert/strict";
import { selectChecks } from "../scripts/ci-scope.mjs";

test("Windows CI checks pull requests once and still allows manual runs", async () => {
  const path = new URL("../.github/workflows/ci.yml", import.meta.url);
  const workflow = Bun.YAML.parse(await Bun.file(path).text());
  assert.ok(Object.hasOwn(workflow.on, "pull_request"));
  assert.ok(!Object.hasOwn(workflow.on, "push"));
  assert.ok(Object.hasOwn(workflow.on, "workflow_dispatch"));
});

test("ordinary docs use focused checks while shipped inputs retain release gates", () => {
  const docs = [
    "README.zh-Hant.md",
    "docs/architecture.md",
    "plans/002-shell-roadmap.md",
    "installer/README.md",
  ];
  assert.deepEqual(selectChecks(docs), { scope: "docs", rustCodeQL: false });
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
    assert.equal(selectChecks([...docs, input]).scope, "full", input);
  }
  assert.deepEqual(selectChecks([]), { scope: "full", rustCodeQL: true });
});

test("browser changes keep package contracts without rebuilding an unchanged GUI", () => {
  const browser = [
    "docs/current-status.md",
    "src/shell/App.svelte",
    "src/app/edge-surfaces.ts",
    "src/shell/styles/layout.css",
    "profile/chrome/fennevia/chrome.manifest",
    "profile/chrome/fennevia/content/runtime/WindowShell.sys.mjs",
    "profile/chrome/fennevia/content/shell/ShellApp.js",
    "profile/chrome/fennevia/content/shell/THIRD_PARTY_NOTICES.txt",
    "program/defaults/pref/fennevia.js",
    "program/fennevia.cfg",
    "package-manifest.json",
    "tests/edge-surfaces.test.mjs",
  ];
  assert.deepEqual(selectChecks(browser), {
    scope: "browser",
    rustCodeQL: false,
  });
  assert.deepEqual(selectChecks([...browser, "installer/Cargo.lock"]), {
    scope: "full",
    rustCodeQL: true,
  });
});

test("frontend tooling and installer UI retain full Windows CI without Rust CodeQL", () => {
  // The frontend-only change in #134 included both generated inventories.
  const files = [
    "biome.json",
    "bun.lock",
    "docs/dependency-reviews/frontend-toolchain-lock-inventory.json",
    "docs/dependency-reviews/tauri-installer-lock-inventory.json",
    "installer/.prettierrc.json",
    "installer/bun.lock",
    "installer/package.json",
    "installer/ui/App.svelte",
    "package.json",
    "scripts/build-frontend.mjs",
    "src/shell/App.svelte",
    "tests/frontend-build.test.mjs",
    "docs/development-workflow.md",
  ];
  const expected = { scope: "full", rustCodeQL: false };
  assert.deepEqual(selectChecks(files), expected);
  assert.deepEqual(selectChecks(files.toReversed()), expected);
  assert.deepEqual(selectChecks(["installer/ui/api.ts"]), expected);
  assert.deepEqual(selectChecks(["bun.lock"]), expected);
});

test("native sources and build inputs keep all CodeQL languages even under browser paths", () => {
  for (const input of [
    ".github/workflows/codeql.yml",
    ".github/scripts/check-windows.ps1",
    "scripts/ci-scope.mjs",
    "installer/Cargo.lock",
    "installer/rust-toolchain.toml",
    "installer/scripts/build-native.mjs",
    "installer/scripts/prepare-distribution.mjs",
    "installer/runtime/webview2.json",
    "installer/vendor/webview2-com/src/options.rs",
    "installer/src-tauri/build.rs",
    "installer/src-tauri/tauri.conf.json",
    "installer/ui/new.rs",
    "installer/ui/Cargo.toml",
    "installer/ui/unknown.json",
    "installer/tests/release_fixture.rs",
    "scripts/lib/FenneviaRelease.psm1",
    "src/new.rs",
    "src/new.cs",
    "src/Cargo.toml",
    "src/.cargo/config.toml",
    "src/rust-toolchain",
    "program/Cargo.lock",
    "program/defaults/pref/Setup.csproj",
    "profile/chrome/fennevia/content/Directory.Build.targets",
    "profile/chrome/fennevia/content/packages.lock.json",
    "src/unknown",
  ]) {
    assert.deepEqual(
      selectChecks(["src/shell/App.svelte", "installer/bun.lock", input]),
      { scope: "full", rustCodeQL: true },
      input,
    );
  }
});
