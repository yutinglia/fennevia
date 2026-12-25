// SPDX-License-Identifier: MPL-2.0

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { JSONC } from "bun";
import { test } from "bun:test";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

const readProjectFile = (relativePath) =>
  readFile(path.join(projectRoot, ...relativePath.split("/")), "utf8");

const normalizeLines = (value) => value.replaceAll("\r\n", "\n");

test("the repository carries the unmodified canonical MPL-2.0 text", async () => {
  const license = normalizeLines(await readProjectFile("LICENSE"));
  const digest = createHash("sha256").update(license).digest("hex");

  assert.equal(
    digest,
    "3f3d9e0024b1921b067d6f7f88deb4a60cbe7a78e76c64e3f1d7fc3b779b9d04",
  );
  assert.match(license, /^Mozilla Public License Version 2\.0$/mu);
  assert.match(license, /^Exhibit A - Source Code Form License Notice$/mu);
  assert.match(
    license,
    /This Source Code Form is "Incompatible With Secondary Licenses"/u,
  );
});

test("package and current project documents declare the approved license", async () => {
  const [packageJson, installer, readme, contributing, agents, policy] =
    await Promise.all([
      readProjectFile("package.json").then(JSON.parse),
      readProjectFile("installer/package.json").then(JSON.parse),
      readProjectFile("README.md"),
      readProjectFile("CONTRIBUTING.md"),
      readProjectFile("AGENTS.md"),
      readProjectFile("docs/licensing-and-provenance.md"),
    ]);

  assert.equal(packageJson.license, "MPL-2.0");
  assert.equal(installer.license, "MPL-2.0");
  assert.equal(installer.private, true);
  assert.equal(packageJson.private, true);
  assert.match(readme, /\[MPL-2\.0\]\(LICENSE\)/u);
  assert.doesNotMatch(readme, /Project license\s+\| Pending/u);
  assert.doesNotMatch(
    contributing,
    /currently has no selected project license/u,
  );
  assert.match(contributing, /contribution under MPL-2\.0/u);
  assert.match(agents, /docs\/licensing-and-provenance\.md/u);
  assert.match(policy, /Copyright 2026 Fennevia contributors\./u);
  assert.match(policy, /No contributor license\s+agreement/u);
  assert.match(policy, /does not grant rights to contributor trademarks/u);
  assert.match(policy, /source repository and exact source file/u);
  assert.match(policy, /Unlicensed, unclear, source-visible-only/u);
});

test("bundled frontend notices match the reviewed packages in both locks", async () => {
  const [notices, root, installer] = await Promise.all([
    readProjectFile("THIRD_PARTY_NOTICES.md"),
    readProjectFile("bun.lock").then(JSONC.parse),
    readProjectFile("installer/bun.lock").then(JSONC.parse),
  ]);

  const svelteIntegrity =
    "sha512-tCXMsu5zRW6DY8VEoHUhC+FQrrq9zNWW0/TijEaP4RJVYildSl2M5MwWtYyE+NPBS45/sI571jeT6OGDH5Ts5Q==";
  const apiIntegrity =
    "sha512-O0uLpOZcFxbHMtkSv8sE6WNTuoUu4pOHtKQn0R6GPAFNJaOgaFa+LrR3emw1jRWA9ebVC8PZUS3Q2p881yFNrA==";
  for (const lock of [root, installer]) {
    assert.equal(lock.packages.svelte[0], "svelte@5.63.0");
    assert.equal(lock.packages.svelte.at(-1), svelteIntegrity);
  }
  const tauri = installer.packages["@tauri-apps/api"];
  assert.equal(tauri[0], "@tauri-apps/api@2.13.0");
  assert.equal(tauri.at(-1), apiIntegrity);

  assert.match(notices, /Svelte 5\.63\.0 runtime subset/u);
  assert.match(notices, /cd687687b668404ffce62be97e1887e1e3521ed1/u);
  assert.ok(notices.includes(svelteIntegrity));
  assert.match(notices, /License: MIT/u);
  assert.match(notices, /THIRD_PARTY_NOTICES\.txt/u);
  assert.match(notices, /@tauri-apps\/api-v2\.13\.0/u);
  assert.match(notices, /fa3ee9f3994658b4c3553fbae2a992ea2ee8fe30/u);
  assert.ok(notices.includes(apiIntegrity));
  assert.match(notices, /Apache-2\.0 OR MIT/u);
  assert.match(notices, /INSTALLER-NOTICES\.txt/u);
  assert.match(notices, /no copied\/adapted\s+implementation/iu);
});

test("the Firefox notice contains only the bundled Svelte runtime", async () => {
  const generatedNotice = await readProjectFile(
    "profile/chrome/fennevia/content/shell/THIRD_PARTY_NOTICES.txt",
  );
  assert.deepEqual(generatedNotice.match(/^Package: .+$/gmu), [
    "Package: svelte@5.63.0",
  ]);
  assert.match(
    generatedNotice,
    /Copyright \(c\) 2016-2026 Svelte Contributors/u,
  );
});
