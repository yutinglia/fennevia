<!-- SPDX-License-Identifier: MPL-2.0 -->

# Build tool maintenance for the Firefox 162 candidate

2026-12-25, owner-requested release checks, Codex. Accepted after lock-only review and installation checks. npm audit reported 16 affected entries at the root and a
critical Vite finding in the installer. This concerns build hosts. Neither
package starts a development server in production.

Update the two Vite pins to 8.3.8 (vitejs/vite, MIT), keeping the Rolldown
1.2 line. The installer uses 8.3.6 and the root uses 8.2.1. The
[Vite advisory](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) lists
8.3.7 as patched in that line. Update ESLint 10.8.1 to 10.17.0
(eslint/eslint, MIT) and typescript-eslint 8.67.0 to 8.77.0
(typescript-eslint/typescript-eslint, MIT) to resolve their vulnerable glob
dependencies. Refresh affected indirect dependency resolutions within declared
ranges. Keep the exact Svelte 5.56.9 runtime, Tauri API, Rust dependencies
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
license checks. No bundled third-party source or license term changed.
