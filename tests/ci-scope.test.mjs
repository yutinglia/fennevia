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
  assert.equal(checkScope(browser), "browser");
  assert.equal(checkScope([...browser, "installer/Cargo.lock"]), "full");
  assert.equal(checkScope(["scripts/ci-scope.mjs", "docs/moved.md"]), "full");
});

test("native sources and build inputs keep all CodeQL languages even under browser paths", () => {
  for (const input of [
    "installer/src-tauri/build.rs",
    "installer/src-tauri/tauri.conf.json",
    "scripts/gui/FenneviaSetup.cs",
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
    assert.equal(checkScope(["src/shell/App.svelte", input]), "full", input);
  }
});
