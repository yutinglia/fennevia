// SPDX-License-Identifier: MPL-2.0

import { test } from "bun:test";
import assert from "node:assert/strict";
import { selectScope } from "../scripts/ci-scope.mjs";

test("Windows CI checks pull requests once and still allows manual runs", async () => {
  const path = new URL("../.github/workflows/ci.yml", import.meta.url);
  const workflow = Bun.YAML.parse(await Bun.file(path).text());
  assert.ok(Object.hasOwn(workflow.on, "pull_request"));
  assert.ok(!Object.hasOwn(workflow.on, "push"));
  assert.ok(Object.hasOwn(workflow.on, "workflow_dispatch"));
});

test("only recognized documentation uses the focused checks", () => {
  const docs = [
    "README.md",
    "README.zh-Hant.md",
    "CONTRIBUTING.md",
    "SECURITY.md",
    "AGENTS.md",
    "docs/architecture.md",
    "plans/002-shell-roadmap.md",
    "installer/README.md",
  ];
  assert.equal(selectScope(docs), "docs");
});

test("browser changes keep package contracts without rebuilding an unchanged GUI", () => {
  for (const input of [
    "src/shell/App.svelte",
    "src/app/edge-surfaces.ts",
    "src/shell/styles/layout.css",
    "src/tools.js",
    "src/tools.mjs",
    "profile/chrome/fennevia/chrome.manifest",
    "profile/chrome/fennevia/content/runtime/WindowShell.sys.mjs",
    "profile/chrome/fennevia/content/shell/ShellApp.js",
    "profile/chrome/fennevia/content/styles.css",
    "profile/chrome/fennevia/content/shell/THIRD_PARTY_NOTICES.txt",
    "program/defaults/pref/fennevia.js",
    "program/fennevia.cfg",
    "package-manifest.json",
    "tests/edge-surfaces.test.mjs",
  ]) {
    assert.equal(
      selectScope(["README.md", input, "docs/current-status.md"]),
      "browser",
      input,
    );
  }
});

test("empty, unknown, tooling, installer and release changes always use full Windows CI", () => {
  assert.equal(selectScope([]), "full");
  for (const input of [
    "unknown",
    "release/INSTALL.md",
    "THIRD_PARTY_NOTICES.md",
    ".github/workflows/ci.yml",
    ".github/scripts/setup-bun.ps1",
    ".github/scripts/check-windows.ps1",
    ".bun-version",
    "biome.json",
    "bun.lock",
    "bunfig.toml",
    "package.json",
    "docs/dependency-reviews/bun-optional-licenses.json",
    "docs/dependency-reviews/frontend-toolchain-lock-inventory.json",
    "docs/dependency-reviews/tauri-installer-lock-inventory.json",
    "installer/bun.lock",
    "installer/bunfig.toml",
    "installer/package.json",
    "installer/ui/App.svelte",
    "installer/ui/api.ts",
    "installer/tests/requests.test.mjs",
    "scripts/build-frontend.mjs",
    "scripts/lib/installer/Planning.ps1",
    "tests/installer.Tests.ps1",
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
    const files = ["docs/current-status.md", "src/shell/App.svelte", input];
    assert.equal(selectScope(files), "full", input);
    assert.equal(selectScope(files.toReversed()), "full", input);
  }
});
