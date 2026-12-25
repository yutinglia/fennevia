# Bun 1.5.0 Windows toolchain review

Review opened 2026-12-25 by Codex for the owner's switch to Bun.
Scope is the Windows development, test and release hosts. Firefox and
the distributed installer have no Bun runtime dependency.

## Proposed change and trust boundary

Bun runs existing local JavaScript tools, the test suites and TypeScript
checks. It resolves packages and checks advisories with the npm registry.
The reviewed [Windows x64 release](https://github.com/oven-sh/bun/releases/tag/bun-v1.5.0)
is native code with the developer or CI runner's permissions. The project
uses the official ZIP directly and pins its SHA-256 in the
[setup script](../../.github/scripts/setup-bun.ps1).

- Upstream revision `9749a871ac9f4fec0bc51eea60116890314e5e37`,
  released 2026-12-18. The downloaded archive matched both the release
  metadata and the release checksum file. These checks do not independently
  authenticate the publisher.
- ZIP SHA-256 `a0d14cdac6a3b97cb232fa0786fd371f2634241067e3e6b7f0ed73dcb3054511`.
  Executable SHA-256 `19c7f6a954e07af88d7bd7dbdbef6fc8f77a361a2dbd0d11d96f45cb45d0734e`.
- [Bun license](https://github.com/oven-sh/bun/blob/bun-v1.5.0/LICENSE.md)
  identifies MIT for Bun and separate terms including LGPL for WebKit.
  Bun, its bundled components and package shims stay on the build host.
  No upstream implementation is copied into project code.

## Test declarations

The three JavaScript tests under TypeScript checking import `bun:test`.
Existing Node declarations cannot describe this module. Retaining the
Node runner was evaluated in [plan 021](../../plans/021-bun-tooling-evaluation.md).
Use the matching declarations in the root tooling configuration only.

| Package | Origin and purpose | Registry SHA-512 |
| --- | --- | --- |
| `@types/bun@1.5.0` | [DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/bun), MIT, development type entry | `0M9ZFP/obsQnRCvch2JAtu4i4NOCs3Joij6C/vIeAnAql2Af90NZbgrFIOY/5KCZPQ0ModYyEfF6iCD95zsawQ==` |
| `bun-types@1.5.0` | [oven-sh/bun](https://github.com/oven-sh/bun/tree/bun-v1.5.0/packages/bun-types), MIT, transitive declarations at the release revision | `HRxf3tNMrtEtkN0nxmBQYyMGxXufB67mFDxuDqxjvBsPsl7w1sdegPZbB7m8I57YhK+wMCNQt3yaKI4NFATr6w==` |

Both registry entries have signature metadata. The DefinitelyTyped entry
has no registry gitHead. Its exact tarball is pinned by integrity.
`bun-types` declares formatting, testing, build and prebuild commands.
None is an install hook. The two trees disable lifecycle scripts and
automatic installation. No new runtime import, native application code,
web asset, privileged permission, Firefox network access or data flow is
required. Retain the separate inventories, linked notices and artifact
checks. Reverting the migration requires restoring both earlier locks,
the Node runner, scripts and CI together and rebuilding from clean trees.

## Resolved review

The installed declaration entry files matched the upstream Git blobs for
[DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped/blob/309cf62ee034831d6e111ba1b6acdb4c3d1107c8/types/bun/index.d.ts)
and [Bun](https://github.com/oven-sh/bun/blob/bun-v1.5.0/packages/bun-types/index.d.ts).
This compares entry files only. The installed DefinitelyTyped package also
includes its MIT license. The two newly resolved packages reuse the existing
`@types/node` and `undici-types` declarations. Node-compatible APIs such as
`node:fs` run inside Bun. No Node executable is needed.

The [root graph](frontend-toolchain-lock-inventory.json) retains all 188
previous name/version/integrity tuples and adds the two declaration
packages. The [installer graph](tauri-installer-lock-inventory.json)
retains 84 JavaScript tuples and 247 Rust crates. Frozen installs using
hoisted directories and the copy backend installed 158 and 52 packages.
Windows skips the 32 optional packages whose [reviewed license metadata](bun-optional-licenses.json)
is keyed by the exact package and tarball integrity. Those entries preserve
the previously reviewed lock evidence at `9a6fea1`. Neither installed tree
contains a package with an install hook. The only flag in each lock belongs
to the macOS-only optional package. The lock reader checks the actual
installed locations, including the hoisted YAML package.

In addition to the existing Rolldown and Lightning CSS native bindings,
Bun creates 11 root and 8 installer executable launchers under `.bin`.
Both inventories enumerate them. No WebAssembly file was found. Bun
invokes the existing lint, type, Vite, PowerShell and Cargo tools and
uses its local cache. The runtime executable and shims are trusted build
inputs, excluded from the Firefox package and distribution.

The registry audits at moderate severity reported no findings for the
two graphs. The [upstream advisory list](https://github.com/oven-sh/bun/security/advisories)
was reviewed separately. The November 2026 entry
[GHSA-p268-p2w7-qr8x](https://github.com/oven-sh/bun/security/advisories/GHSA-p268-p2w7-qr8x)
lists 1.4.5 as patched. An audit cannot rule out future advisories or
compromise of build tools. Accept this exact version for Windows tooling
only. Upgrades require a fresh release digest, graph and executable review,
advisory checks, both frozen installs and deterministic artifact validation.
