<!-- SPDX-License-Identifier: MPL-2.0 -->

# Build tool maintenance for the Firefox 162 candidate

2026-12-25, owner-requested release checks, Codex. Accepted after lock-only review and installation checks. npm audit reported 16 affected entries at the root and a
critical Vite finding in the installer. This concerns build hosts. Neither
package starts a development server in production.

Update the two Vite pins to 8.3.8 (vitejs/vite, MIT), keeping the Rolldown
1.2 line. The installer used 8.3.6 and the root used 8.2.1. The
[Vite advisory](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) lists
8.3.7 as patched in that line. Update ESLint 10.8.1 to 10.17.0
(eslint/eslint, MIT) and typescript-eslint 8.67.0 to 8.77.0
(typescript-eslint/typescript-eslint, MIT) to resolve their vulnerable glob
dependencies. Refresh affected indirect dependency resolutions within declared
ranges. Keep the exact Svelte 5.56.9 runtime, Tauri API
and offline WebView2 unchanged. No additional runtime library.

These are existing Svelte build and TypeScript lint consumers. Removing them
would require replacing the compiler integration, deterministic packaging and
lint configuration. Node 24.18.0 and npm 11.16.0 resolve registry tarballs
and use local caches, with lifecycle scripts disabled. The three direct
packages declare no install hook. Check the resolved graphs, licenses, native
bindings and upstream pins before executing the changed tooling. Regenerate
both inventories and packaged output, scan and repeat the release gates.
Rollback as one change to the pair of manifests and lockfiles at 2f6cc36,
then reinstall with npm ci --ignore-scripts and rebuild. That restores the
old audit findings and must not be used to publish.

## Resolved graphs and execution

Inspected the npm metadata, registry integrity fields and upstream release
commits via gh. Upstream tags establish release activity. They do not prove
tarball equivalence. The exact registry tarballs, SHA-512 values and licenses
are in [the frontend inventory](frontend-toolchain-lock-inventory.json)
and [the installer inventory](tauri-installer-lock-inventory.json).

| Package | Upstream release commit | Published license file |
| --- | --- | --- |
| Vite 8.3.8 | b39e6e63dcbfc3cf4be871acf3554efbd6d0e268 | LICENSE.md |
| Rolldown 1.2.19 | b9c75ddc8bd50f2c1a4c7be0b548bdab5cba85ab | LICENSE |
| ESLint 10.17.0 | 730fb46b00b2ab6dc1b977b685972d8b6389950a | LICENSE |
| typescript-eslint 8.77.0 | d94e6893320bcca2af172c4080401b66e8d39030 | LICENSE |

The root has 188 locked paths and 156 installed. The installer has 84 locked
paths and 52 installed. Both retain only the optional macOS fsevents install
flag. No installed lifecycle hook ran. All packages resolve from the npm
registry. Both use the same Rolldown version. The sixteen optional MIT
Rolldown targets cover Android, Darwin, FreeBSD, Linux, OpenHarmony, WASI
and Windows. The added emnapi/WASI packages support optional targets. Only
the Windows x64 MSVC Rolldown and Lightning CSS bindings are installed here,
with no installed WASM. Changes to cache packages, minimatch (BlueOak),
brace-expansion, cross-spawn, semver, devalue, PostCSS and source-map-js
stay in the build graph. No runtime service, user data access or network
request was added. The compiler writes the existing two shell assets,
bridge and installer frontend. No extra executable is shipped.

Both exact npm ci installs with scripts disabled and both npm audits passed
with zero findings. See the [release record](../research/firefox-162-0.21.0-beta.1-release-validation.md)
for build and scan results. Future updates require the same inventory and
license checks. The npm update does not change bundled third-party runtime versions.

## Installer advisory follow-up

2026-12-25, Codex, same request. Before final staging, cargo audit against
RustSec db bc59f0e1a3b483937cc168f612e1fee83e0216ec reported five advisories
on three Windows dependencies. Supersede the preliminary f8d6caa archive.
Use patch-level fixes for the existing JSON, webview and URL dependencies.

| crates.io unit | Previous | Advisory | Registry SHA-256 |
| --- | --- | --- | --- |
| serde_json 1.0.157 | 1.0.154 | RUSTSEC-2026-0649, 0650, 0659 | debc07d7854b58dfc9e9b75c1ed833dbc8fa7e5a1458fc0c7e33d217567eb9cc |
| cookie 0.18.3 | 0.18.2 | RUSTSEC-2026-0594 | d55f2d6c30eeec7d5c6f98bd4395d4abb1895629eab97ee6522d340623615f8a |
| url 2.5.9 | 2.5.8 | RUSTSEC-2026-0592 | f00cd2407bb42c0ef17be88d4cf020f5cceffd121665bac9b8b9493a369b3b1a |

Reviewed the current non-yanked MIT OR Apache-2.0 releases from serde-rs/json,
SergioBenitez/cookie-rs and servo/rust-url. JSON is used in the installer,
worker and IPC. Tauri, wry and code generation depend on cookie and url.
Reimplementing these parsers would not remove framework dependencies.
Update the direct exact pin and target only these resolutions in Cargo.lock.
Use the existing registry, Cargo cache, MSVC and offline WebView2 packaging.
No new permission, outbound runtime call or browser dependency is needed.
These changes affect the bundled native installer. Refresh source pins and
license hashes via the installer inventory and regenerate INSTALLER-NOTICES.
Revert the Cargo manifest, lock and inventory together to recover f8d6caa
locally, never to publish that superseded candidate.

The registry also marked serde, serde_core and serde_derive 1.0.229
and pin-project-lite 0.2.17 as yanked. Select their non-yanked releases
1.0.230 (serde-rs/serde) and 0.2.19 (taiki-e/pin-project-lite).
These are the existing derive and async support libraries used in the
Windows graph. The url change brings form_urlencoded 1.2.3 from the same
project. These five crates retain the MIT/Apache-2.0 choice. Check the exact
published units, notices and VCS metadata in the regenerated inventory.

**Accepted after resolution.** Compared f8d6caa with the locked graph.
Only the eight named crates changed versions. All carry LICENSE-APACHE
and LICENSE-MIT. The build-script set is unchanged (cookie, serde,
serde_core and serde_json among these eight). No new compiler plugin, network
download step, binding, capability or change in process privilege. Existing
serde_derive macros still run at build time. The Windows metadata inventory
remains 247 crates. The eight new checksums matched crates.io. Exact
published revisions and license-file hashes are in the linked inventory.

The same cargo audit --no-fetch --db <PINNED_RUSTSEC> --json now reports
zero vulnerabilities and zero yanked packages. Three informational warnings
remain on the cross-platform lock. chrono (RUSTSEC-2026-0543, unmaintained)
appears in filtered metadata through serde_with. chrono, proc-macro-error
(RUSTSEC-2024-0370) and glib (RUSTSEC-2024-0429) are absent from cargo tree
--workspace --target x86_64-pc-windows-msvc --locked --edges normal,build.
Recheck if target features change. Advisory counts do not establish that
any specific vulnerable path was reachable from Fennevia.
