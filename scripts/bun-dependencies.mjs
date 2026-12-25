// SPDX-License-Identifier: MPL-2.0
import { JSONC, version } from "bun";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { extname, join } from "node:path";
import { isDeepStrictEqual } from "node:util";

// Bun's lock has no license field. Windows skips these optional packages.
// Bind each reviewed license to the exact registry tarball in both trees.
const skippedLicenses = JSON.parse(
  readFileSync(
    new URL(
      "../docs/dependency-reviews/bun-optional-licenses.json",
      import.meta.url,
    ),
    "utf8",
  ),
).packages;
const nativeExtensions = new Set([".dll", ".exe", ".node", ".wasm"]);
const lifecycleNames = ["preinstall", "install", "postinstall"];

/** @param {string} root */
function scanInstall(root) {
  if (!lstatSync(join(root, "node_modules")).isDirectory())
    throw new Error("FENNEVIA_DEPENDENCY_AUDIT_LINK");
  const manifests = new Set();
  const shims = new Set();
  /** @type {string[]} */
  const nativeFiles = [];
  /** @param {string} directory */
  function visit(directory) {
    for (const entry of readdirSync(join(root, directory), {
      withFileTypes: true,
    })) {
      const path = `${directory}/${entry.name}`;
      if (entry.isSymbolicLink())
        throw new Error("FENNEVIA_DEPENDENCY_AUDIT_LINK");
      if (directory === "node_modules/.bin" && entry.isFile())
        shims.add(entry.name);
      if (entry.isDirectory()) visit(path);
      else if (
        entry.name === "package.json" &&
        /(?:^|\/)node_modules\/(?:@[^/]+\/)?[^/]+$/u.test(directory)
      ) {
        manifests.add(directory);
      } else if (nativeExtensions.has(extname(entry.name).toLowerCase()))
        nativeFiles.push(path);
    }
  }
  visit("node_modules");
  return { manifests, shims, nativeFiles: nativeFiles.sort() };
}

/**
 * Bun hoisted keys omit the node_modules separators. Parse each scoped name
 * as a unit and reject aliases, non-registry sources and unsupported layouts.
 * @param {string} key
 * @param {unknown} tuple
 */
function readEntry(key, tuple) {
  const names = key.match(/(?:@[a-z0-9._-]+\/)?[a-z0-9][a-z0-9._-]*/gu);
  const name = names?.at(-1);
  if (
    !names ||
    !name ||
    names.join("/") !== key ||
    !Array.isArray(tuple) ||
    tuple.length !== 4
  ) {
    throw new Error("FENNEVIA_DEPENDENCY_AUDIT_ENTRY_INVALID");
  }
  const [id, source, details, integrity] = tuple;
  const packageVersion =
    typeof id === "string" ? id.slice(name.length + 1) : "";
  if (
    id !== `${name}@${packageVersion}` ||
    !/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/u.test(packageVersion) ||
    source !== "" ||
    !details ||
    typeof details !== "object" ||
    Array.isArray(details) ||
    typeof integrity !== "string" ||
    !/^sha512-[A-Za-z0-9+/]{86}==$/u.test(integrity)
  ) {
    throw new Error("FENNEVIA_DEPENDENCY_AUDIT_ENTRY_INVALID");
  }
  const packagePath = "node_modules/" + names.join("/node_modules/");
  return {
    name,
    id,
    version: packageVersion,
    packagePath,
    details,
    integrity,
    parent: names.slice(0, -1).join("/"),
    resolved: `https://registry.npmjs.org/${name}/-/${name.split("/").at(-1)}-${packageVersion}.tgz`,
  };
}

/**
 * @param {Map<string, ReturnType<typeof readEntry>>} graph
 * @param {string[]} direct
 * @param {boolean} includeOptional
 */
function reachable(graph, direct, includeOptional) {
  const result = new Set(direct);
  for (const key of result) {
    const entry = graph.get(key);
    if (!entry) throw new Error("FENNEVIA_DEPENDENCY_AUDIT_GRAPH_INVALID");
    const deps = {
      ...entry.details.dependencies,
      ...(includeOptional ? entry.details.optionalDependencies : {}),
    };
    for (const name of Object.keys(deps)) {
      let parent = key;
      while (parent && !graph.has(`${parent}/${name}`))
        parent = graph.get(parent)?.parent ?? "";
      result.add(parent ? `${parent}/${name}` : name);
    }
  }
  return result;
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function record(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** @param {string} root */
export function readBunDependencies(root) {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const bytes = readFileSync(join(root, "bun.lock"));
  const lock = JSONC.parse(bytes.toString("utf8"));
  if (!record(lock) || !record(lock.packages) || !record(lock.workspaces)) {
    throw new Error("FENNEVIA_DEPENDENCY_AUDIT_LOCK_INVALID");
  }
  const workspace = lock.workspaces[""];
  if (
    pkg.packageManager !== `bun@${version}` ||
    pkg.engines?.bun !== version ||
    !isDeepStrictEqual(pkg.trustedDependencies, []) ||
    !isDeepStrictEqual(lock.trustedDependencies, []) ||
    lock.lockfileVersion !== 2 ||
    !record(workspace) ||
    workspace.name !== pkg.name ||
    Object.keys(lock.workspaces).length !== 1 ||
    !isDeepStrictEqual(workspace.devDependencies, pkg.devDependencies) ||
    !isDeepStrictEqual(workspace.dependencies, pkg.dependencies)
  ) {
    throw new Error("FENNEVIA_DEPENDENCY_AUDIT_TOOLCHAIN_INVALID");
  }
  const graph = new Map(
    Object.entries(lock.packages).map(([key, tuple]) => [
      key,
      readEntry(key, tuple),
    ]),
  );
  const direct = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const [name, expected] of Object.entries(direct)) {
    if (graph.get(name)?.version !== expected)
      throw new Error("FENNEVIA_DEPENDENCY_AUDIT_PIN_INVALID");
  }
  if (
    !graph.size ||
    reachable(graph, Object.keys(direct), true).size !== graph.size
  ) {
    throw new Error("FENNEVIA_DEPENDENCY_AUDIT_GRAPH_INVALID");
  }
  const required = reachable(graph, Object.keys(direct), false);
  const production = reachable(
    graph,
    Object.keys(pkg.dependencies ?? {}),
    true,
  );
  const { manifests, shims, nativeFiles } = scanInstall(root);
  const packages = [];
  for (const [key, entry] of graph) {
    const { name, id, version, packagePath, details, integrity, resolved } =
      entry;
    const installed = manifests.delete(packagePath);
    const optional = !required.has(key);
    const manifest = installed
      ? JSON.parse(
          readFileSync(join(root, packagePath, "package.json"), "utf8"),
        )
      : null;
    const skipped =
      skippedLicenses[id]?.integrity === integrity ? skippedLicenses[id] : null;
    const license = installed
      ? (manifest.license?.type ?? manifest.license)
      : skipped?.license;
    if (
      typeof license !== "string" ||
      !license ||
      (installed
        ? manifest.name !== name || manifest.version !== version
        : !optional || !skipped)
    ) {
      throw new Error("FENNEVIA_DEPENDENCY_AUDIT_MANIFEST_INVALID");
    }
    if (
      installed &&
      (details.hasInstallScript ||
        lifecycleNames.some((script) =>
          Object.hasOwn(manifest.scripts ?? {}, script),
        ))
    ) {
      throw new Error(
        "FENNEVIA_DEPENDENCY_AUDIT_INSTALLED_LIFECYCLE_UNEXPECTED",
      );
    }
    // Bun represents unsupported target names as "none". Keep the upstream
    // platform names from the same reviewed tarballs in the inventory.
    const cpu = details.cpu === "none" ? skipped?.cpu : details.cpu;
    const os = details.os === "none" ? skipped?.os : details.os;
    if ((details.cpu && !cpu) || (details.os && !os))
      throw new Error("FENNEVIA_DEPENDENCY_AUDIT_PLATFORM_INVALID");
    packages.push({
      bin:
        typeof details.bin === "string"
          ? { [name]: details.bin }
          : (details.bin ?? null),
      cpu: cpu ? [cpu].flat() : null,
      dev: !production.has(key),
      hasInstallScript: Boolean(details.hasInstallScript),
      installed,
      integrity,
      libc: details.libc ? [details.libc].flat() : null,
      license,
      lifecycleScripts: {},
      name,
      optional,
      os: os ? [os].flat() : null,
      packagePath,
      resolved,
      version,
    });
  }
  if (manifests.size)
    throw new Error("FENNEVIA_DEPENDENCY_AUDIT_UNLOCKED_PACKAGE");
  // An in-place upgrade can leave a launcher behind when a package drops a CLI.
  if (process.platform === "win32") {
    const expected = new Set();
    for (const pkg of packages) {
      if (!pkg.installed || !pkg.bin) continue;
      for (const name of Object.keys(pkg.bin)) {
        expected.add(`${name}.exe`);
        expected.add(`${name}.bunx`);
      }
    }
    if (!isDeepStrictEqual(shims, expected))
      throw new Error(
        "FENNEVIA_DEPENDENCY_AUDIT_SHIMS_INVALID: reinstall into a clean node_modules",
      );
  }
  packages.sort((a, b) => a.packagePath.localeCompare(b.packagePath, "en"));
  return {
    schemaVersion: 2,
    generatedFrom: "bun.lock",
    bunLockSha256: createHash("sha256").update(bytes).digest("hex"),
    packageManager: pkg.packageManager,
    platform: { arch: process.arch, bun: version, os: process.platform },
    summary: {
      binPackageCount: packages.filter((p) => p.bin).length,
      directDependencyCount: Object.keys(direct).length,
      installScriptFlagCount: packages.filter((p) => p.hasInstallScript).length,
      installedLifecyclePackageCount: 0,
      installedPackagePathCount: packages.filter((p) => p.installed).length,
      lockPackagePathCount: packages.length,
      nativeFileCount: nativeFiles.length,
      optionalPackagePathCount: packages.filter((p) => p.optional).length,
      uniqueNameVersionCount: new Set(
        packages.map((p) => `${p.name}@${p.version}`),
      ).size,
      wasmFileCount: nativeFiles.filter((file) =>
        file.toLowerCase().endsWith(".wasm"),
      ).length,
    },
    nativeFiles,
    packages,
  };
}
