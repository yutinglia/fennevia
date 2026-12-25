// SPDX-License-Identifier: MPL-2.0
import { JSONC, version } from "bun";
import { onTestFinished, test } from "bun:test";
import assert from "node:assert/strict";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { readBunDependencies } from "../scripts/bun-dependencies.mjs";

const integrity = "sha512-" + Buffer.alloc(64).toString("base64");
const fsevents = "fsevents@2.3.3";
const licenses = JSON.parse(
  readFileSync(
    new URL(
      "../docs/dependency-reviews/bun-optional-licenses.json",
      import.meta.url,
    ),
    "utf8",
  ),
).packages;
const reviewed = licenses[fsevents];

test("both projects resolve only the same TypeScript 7 compiler", () => {
  const root = new URL("../", import.meta.url);
  const read = (name) => JSONC.parse(readFileSync(new URL(name, root), "utf8"));
  const expected = read("package.json").devDependencies.typescript;
  assert.match(expected, /^7\.\d+\.\d+$/u);
  for (const prefix of ["", "installer/"]) {
    assert.equal(
      read(prefix + "package.json").devDependencies.typescript,
      expected,
    );
    const packages = Object.values(read(prefix + "bun.lock").packages);
    const compilers = packages
      .map(([id]) => id)
      .filter((id) => id.startsWith("typescript@"));
    assert.deepEqual(compilers, [`typescript@${expected}`]);
  }
});

function fixture() {
  const parent = realpathSync(tmpdir());
  const root = mkdtempSync(join(parent, "fennevia-inventory-"));
  onTestFinished(() => {
    assert.equal(dirname(root), parent);
    assert.equal(realpathSync(root), root);
    rmSync(root, { recursive: true, force: true });
  });
  const write = (path, data) => {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(data));
  };
  const workspace = {
    name: "fixture",
    dependencies: { x: "2.0.0" },
    devDependencies: { "@tool/test": "1.0.0" },
  };
  write("package.json", {
    ...workspace,
    packageManager: `bun@${version}`,
    engines: { bun: version },
    trustedDependencies: [],
  });
  const x = { name: "x", version: "2.0.0", license: "MIT" };
  write("node_modules/x/package.json", x);
  write("node_modules/@tool/test/package.json", {
    name: "@tool/test",
    version: "1.0.0",
    license: "ISC",
  });
  write("node_modules/@tool/test/node_modules/x/package.json", {
    ...x,
    version: "1.0.0",
  });
  const packages = {
    x: ["x@2.0.0", "", {}, integrity],
    "@tool/test": [
      "@tool/test@1.0.0",
      "",
      {
        dependencies: { x: "1.0.0" },
        optionalDependencies: { fsevents: "2.3.3" },
      },
      integrity,
    ],
    "@tool/test/x": ["x@1.0.0", "", {}, integrity],
    fsevents: [
      fsevents,
      "",
      { os: "darwin", hasInstallScript: true },
      reviewed.integrity,
    ],
  };
  return {
    packages,
    write,
    x,
    audit(trustedDependencies = []) {
      write("bun.lock", {
        lockfileVersion: 2,
        trustedDependencies,
        workspaces: { "": workspace },
        packages,
      });
      return readBunDependencies(root);
    },
  };
}

test("Bun inventories reject unreviewed lifecycle script permissions", () => {
  const { audit } = fixture();
  assert.throws(() => audit(["x"]), /TOOLCHAIN_INVALID/u);
});

test("Bun inventory preserves hoisting, platform evidence and installed native files", () => {
  const { audit, write, packages } = fixture();
  packages["@tool/test"][2].bin = { test: "test.js" };
  write("node_modules/.bin/test.exe", "");
  write("node_modules/.bin/test.bunx", "");
  write("node_modules/@tool/test/lib/binding.node", "");
  const report = audit();
  assert.equal(report.summary.lockPackagePathCount, 4);
  assert.equal(report.summary.installedPackagePathCount, 3);
  assert.equal(report.summary.optionalPackagePathCount, 1);
  assert.equal(report.summary.installScriptFlagCount, 1);
  assert.deepEqual(report.nativeFiles, [
    "node_modules/.bin/test.exe",
    "node_modules/@tool/test/lib/binding.node",
  ]);
  const nested = report.packages.find(
    (p) => p.packagePath === "node_modules/@tool/test/node_modules/x",
  );
  assert.equal(nested.dev, true);
  assert.equal(nested.version, "1.0.0");
  const skipped = report.packages.find((p) => p.name === "fsevents");
  assert.equal(skipped.license, "MIT");
  assert.equal(skipped.installed, false);
});

test.skipIf(process.platform !== "win32")(
  "Windows inventories reject stale and incomplete Bun launchers",
  () => {
    const { audit, write, packages } = fixture();
    packages.x[2].bin = { example: "cli.js" };
    write("node_modules/.bin/example.exe", "");
    assert.throws(audit, /SHIMS_INVALID/u);
    write("node_modules/.bin/example.bunx", "");
    assert.doesNotThrow(audit);
    write("node_modules/.bin/tsserver.exe", "");
    write("node_modules/.bin/tsserver.bunx", "");
    assert.throws(audit, /SHIMS_INVALID/u);
  },
);

test("Bun inventory refuses foreign sources, missing pins and unreviewed optional artifacts", () => {
  const { packages, audit } = fixture();
  packages.x[1] = "https://example.invalid/x.tgz";
  assert.throws(audit, /ENTRY_INVALID/u);
  packages.x[1] = "";
  packages.fsevents[3] = integrity;
  assert.throws(audit, /MANIFEST_INVALID/u);
  packages.fsevents[3] = reviewed.integrity;
  packages.x[0] = "x@2.0.1";
  assert.throws(audit, /PIN_INVALID/u);
});

test("unsupported Bun platform tokens require the reviewed tarball's platform metadata", () => {
  const { audit, packages } = fixture();
  const name = "@typescript/typescript-linux-loong64";
  const id = Object.keys(licenses).find((key) => key.startsWith(name + "@"));
  assert.ok(id);
  packages["@tool/test"][2].optionalDependencies[name] = id.slice(
    name.length + 1,
  );
  packages[name] = [
    id,
    "",
    { cpu: "none", os: "linux" },
    licenses[id].integrity,
  ];
  const target = audit().packages.find((entry) => entry.name === name);
  assert.deepEqual(target.cpu, ["loong64"]);
  assert.deepEqual(target.os, ["linux"]);
  assert.equal(target.license, "Apache-2.0");
  assert.equal(target.installed, false);
  packages[name][2].os = "none";
  assert.throws(audit, /PLATFORM_INVALID/u);
});

test("Bun inventory rejects unexpected installed dependencies and lifecycle scripts", () => {
  const { audit, write, x } = fixture();
  write("node_modules/x/package.json", { ...x, version: "1.0.0" });
  assert.throws(audit, /MANIFEST_INVALID/u);
  write("node_modules/x/package.json", {
    ...x,
    scripts: { postinstall: "fixture" },
  });
  assert.throws(audit, /LIFECYCLE_UNEXPECTED/u);
  write("node_modules/x/package.json", x);
  write("node_modules/unlocked/package.json", { ...x, name: "unlocked" });
  assert.throws(audit, /UNLOCKED_PACKAGE/u);
});
