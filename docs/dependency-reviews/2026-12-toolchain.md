# December 2026 toolchain review

2026-12-25 · Codex · Owner-requested dependency update and TypeScript 7 migration.
This review covers the pinned Windows x64 toolchain and the two frontend
runtimes. It updates the [previous build review](firefox-162-build-tools.md)
and the dependency graphs in the [Bun 1.5.0 review](bun-1.5.0.md).

## Bun and the two dependency trees

Keep Bun 1.5.0 and `@types/bun` 1.5.0. Both projects use the npm registry,
exact direct versions, separate Bun locks, disabled auto-install and an
empty trusted dependency list. Frozen installs used `--ignore-scripts`,
`--no-env-file`, the hoisted linker and the copy backend. The inventories
record tarball URLs, integrity, package paths, CLI entries, platform
restrictions and native files.

The following counts describe the original TypeScript 7 migration at
`v0.22.0-beta.1`. The [formatting follow-up](#formatting-follow-up)
records the subsequent removal of two development dependencies.

| Project | Direct | Locked | Installed | Optional | Native files |
| --- | ---: | ---: | ---: | ---: | ---: |
| Root | 11 | 113 | 58 | 60 | 14 |
| Installer | 10 | 101 | 55 | 50 | 12 |

The root moved from 190 locked packages to 113, largely by removing the
ESLint stack. The installer moved from 84 to 101. Across both locks,
114 distinct name/version pairs matched registry tarball URLs, SHA-512
integrity and license data. All had signature metadata and 53 had provenance
metadata. Signatures were not independently verified. The [optional license
record](bun-optional-licenses.json) covers exactly the 55 packages absent
from at least one applicable Windows tree. Each entry requires the matching
tarball integrity, including platform names Bun encodes as `none`.

Only the skipped macOS package `fsevents@2.3.3` declares an install hook.
Neither installed tree contained preinstall, install or postinstall hooks
or WebAssembly files. Both `bun audit --audit-level=moderate` checks reported
no vulnerabilities. These checks cover published advisories at review time.

## Type checking, lint and build tools

Both projects use [TypeScript 7.1.2](https://github.com/microsoft/TypeScript/tree/715a8bf8d11b6ffac48be74167ea8caefa09e7a7)
with `svelte-check` 4.8.2 and Svelte's [content mapper 0.2.2](https://github.com/sveltejs/language-tools/tree/8c052363cf3953ba607ea0a04c653f71f8a6b4e0/packages/typescript-content-mapper).
The mapper lets the native compiler check Svelte sources. Its server uses
standard input and output and brings in the Svelte configuration loader,
`svelte2tsx`, `vscode-jsonrpc`, `dedent-js` and `scule`. The compiler and
its Windows package carry Apache-2.0 `LICENSE` and `NOTICE.txt` files.
The mapper carries an MIT `LICENSE`. Both trees use `@types/node` 26.6.12
for declarations. Neither lock retains TypeScript 6.

`typescript-eslint` 8.77.0 rejected TypeScript 7 during loading. Replace
the ESLint stack with [Biome 2.6.12](https://github.com/biomejs/biome/tree/691c06857888c5107cf320e5441cf38f5b6ec0dc/packages/@biomejs/biome)
for linting both trees. The initial migration retained Prettier 3.10.3
and its Svelte plugin 4.2.0 for formatting. Biome's wrapper and ten
platform packages declare MIT or Apache-2.0. Use the MIT option and keep
the wrapper's `LICENSE-MIT`,
`ROME-LICENSE-MIT` and `LICENSE-APACHE`. All eleven registry provenance
payloads referenced the linked revision and matched their tarball digests.
The wrapper spawns the platform executable. Keep
[`BIOME_BINARY`](https://biomejs.dev/reference/environment-variables/#biome_binary)
unset to use the reviewed binary.

Vite 8.4.6, the Svelte plugin 7.4.0 and Rolldown 1.6.0 build the frontends.
Vite's CLI can query Windows process creation times through
`napi-windows-process-start-time` 0.1.0 with a PowerShell fallback.
The following files matched the contents of the integrity-checked registry
tarballs. Bun adds eight launchers in the root and seven in the installer.
An in-place upgrade left obsolete TypeScript 6 `tsserver` launchers.
Fresh frozen installs reproduced both inventories without them. The
Windows audit now checks the exact launcher names against the installed
packages in the lock before generating either inventory.

| Windows build input | SHA-256 |
| --- | --- |
| TypeScript `lib/tsc.exe` | `5e5a2810d8a41632244aa5936565eb669f74bd89ac7ebe6e1836267b17681a24` |
| Biome `biome.exe` (root only) | `4079a3bdc2b0eac898ac626831b779bd8547236a10cbbbe2138a005b2e9f3ecd` |
| Rolldown x64 binding | `bab9e08507303084e1a954ca35813eac87bc0485c2c8f41a5f12d6a2c430ad61` |
| Lightning CSS 1.33.0 x64 binding | `d043df0f0675e7fffed4cf8b8c33e28639ec9f21d445c21e7fe4985e4a9b5a91` |
| Process creation time x64 binding | `9ae07ee1c98a9cc84dae577569b501c982adb82db8c68ea949b2877f0da82860` |
| Process creation time arm64 binding shipped in the same package | `8a26731293600f22cde01eee20eabd328a40dc7da8df5e006b8416fb10116d61` |

## Formatting follow-up

After the 0.22 prerelease tag, both projects switched formatting to the
same pinned Biome executable used for linting. Removing Prettier and
`prettier-plugin-svelte` from each lock changed no other package version
or integrity value. The previous formatter decision is superseded.

| Current Windows x64 inventory | Direct | Locked | Installed | Optional | Native files | Launchers |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Root](frontend-toolchain-lock-inventory.json) | 9 | 111 | 56 | 60 | 13 | 7 |
| [Installer](tauri-installer-lock-inventory.json) | 8 | 99 | 53 | 50 | 11 | 6 |

Clean frozen installs reproduced both inventories. Both Bun audits passed.
All 37 Svelte components produced byte-identical client and server JavaScript
before and after formatting, excluding source maps. The installer uses a
120-column template width to preserve inline spacing in the review summary.
The Firefox CSS bundle and hashes were regenerated from the reformatted
sources. The shipped JavaScript bundles and bundled licenses are unchanged.
To revert this change alone, restore the formatter configuration, locks,
inventories and source formatting from the tag, reinstall both trees and
rebuild the Firefox package.

## Distributed JavaScript and notices

Both frontends bundle selected [Svelte 5.63.0](https://github.com/sveltejs/svelte/tree/cd687687b668404ffce62be97e1887e1e3521ed1/packages/svelte)
modules. The MIT `LICENSE.md` credits the 2016–2026 Svelte Contributors
and has SHA-256 `ed402323cd03e1bd096ad620548e05437207069df96272e2d9a98276aa443533`.
The Firefox build replaces reviewed diagnostic URLs and includes the
license in `THIRD_PARTY_NOTICES.txt`.

Only the installer embeds [Tauri API 2.13.0](https://github.com/tauri-apps/tauri/tree/fa3ee9f3994658b4c3553fbae2a992ea2ee8fe30/packages/api)
from tag `@tauri-apps/api-v2.13.0`. Use the MIT option. The installer
preserves Svelte's license and both Tauri license files in
`INSTALLER-NOTICES.txt`. The SHA-256 of `LICENSE-MIT` is
`9dd42ea92cff2ede5cd477cbfcce051b2d0115c0ac7f368ee88cb545055dff1d`
and that of `LICENSE-APACHE-2.0` is
`0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594`.
See the [repository notices](../../THIRD_PARTY_NOTICES.md) for attribution.

## Frontend decision and rollback

Accept these exact versions for the roles above. The build tools run with
the host user's permissions and can affect privileged output. Registry
access, audit queries and Bun's package cache stay on build hosts. No new
Firefox network access, user-data flow or content-accessible mapping is
required. Preserve the dependency, artifact and release checks.

For upgrades, review the release changes, both resolved graphs, platform
packages, executable hashes, scripts, advisories and bundled notices.
Rebuild the two inventories, run both verification suites and compare
the generated package with the committed manifest. To roll back, restore
the manifests, locks, tool configuration, checks and notices together from
`b97c564`, reinstall both clean trees and regenerate the package. The
previous lint stack requires restoring its matching TypeScript version.

## Native installer and fixed runtime

This update supersedes the pins in the [initial installer review](tauri-installer-2026-11-09.md).
Rust 1.101.0 builds [Tauri 2.13.1 and tauri-build 2.8.1](https://github.com/tauri-apps/tauri/tree/e8a798648533627cda58889c09ec970a47e56dc8)
with [Wry 0.58.2](https://github.com/tauri-apps/wry/tree/77a538dbd176c31ea3f354ff0c80d1b698862106).
The [Windows inventory](tauri-installer-lock-inventory.json) covers 223
crates. The 77 updated Windows archives matched Cargo lockfile checksums.
The changed build scripts and procedural macros still execute only at build
time. The RustSec check of the lockfile used database revision
`bc59f0e1a3b483937cc168f612e1fee83e0216ec` and reported no advisories.

The workspace now uses `windows-sys` 0.101.0. The file rename and deletion
flags use the new byte representation with the same values. Keep
`windows-core` 0.62.2 for the COM types shared by Wry and `webview2-com`
0.39.1. Wry still creates default environment options. Keep the
[local crash-reporting change](../../installer/vendor/webview2-com/FENNEVIA-PATCH.md)
and the original MIT notice. The [selectors 0.41.0 sources](https://github.com/servo/stylo/tree/34d25f741765a0bdb894f8271852e633299352d8/selectors)
retain MPL-2.0 headers. Preserve the supplemental license and the Rust
standard library notices from the pinned toolchain.

The [fixed WebView2 inventory](../../installer/runtime/webview2.json)
records the official Microsoft x64 CAB for 158.0.4370.61, SHA-256
`46f5d06fa2d0709513f0e92df5ece1d95acd22b2748bb17385bd35e8b0514567`.
The CAB and browser executable had valid Microsoft signatures. Repeated
extraction matched the paths, sizes and hashes of all 258 files. Rust embeds
the reviewed inventory. The PowerShell verifier pins its complete SHA-256
`ce33f8761c386c6e291e90d48a7720d864854a2d09aa6859fefcb804fe91ee9a`.
Both reject a replacement inventory even with matching per-file hashes. All 40
EXE and DLL signatures were valid, including Google's Widevine library.
The distribution includes the existing [runtime license](../../installer/runtime/WEBVIEW2-LICENSE.txt).
The SDK loader remains 1.0.3800.47. Review the Microsoft redistribution
terms, end-user agreement and privacy obligations before wider distribution.

[WebView2 159](https://learn.microsoft.com/en-us/microsoft-edge/webview2/release-notes/runtime/159)
requires setting and maintaining folder access controls for an unpackaged
fixed runtime on Windows 10 and 11. The portable ZIP currently performs no
such changes. Keep the sandbox intact and reassess the deployment model
before moving to 159. Version 158 lacks later security fixes. The verified
scope is the existing Windows 11 test environment and embedded local UI.

Recheck the fixed runtime signatures, exact file inventories, cross-engine
tests, GUI startup and worker IPC when updating this set. To roll back the
installer, use the previous package with its own verifier and notices.
Never combine its launcher or manifests with the new distribution.
