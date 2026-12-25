<!-- SPDX-License-Identifier: MPL-2.0 -->
# Native Windows installer

Tauri 2/Svelte/Rust implements discovery, explicit saved locations, status,
preview, install/update/repair/disable/enable/uninstall, rollback and a separate
UAC worker. The GUI never invokes PowerShell. `scripts/fennevia.ps1` remains an
independent backup and shares the saved Firefox/profile pairs. Windows x64 is
the current target; choosing Tauri does not establish Linux support.

Extract the complete package and run `FenneviaSetup.exe` as a standard user.
Its adjacent release source is verified automatically. Select a Firefox build
and profile, optionally save the pair, preview the relative-path changes, then
confirm. Nothing is silently selected or installed. Close all Firefox processes.
Keep the original ZIP. The native worker and PowerShell now share the
browser package digest on Install and Update. Older native records require
their exact release for Enable and one-sided Repair. See the
[ownership and registration rules](../docs/installation.md#4-ownership-and-conflicts).

Default profiles require extra confirmation. Setup accepts Firefox stable
153+ with a warning. The 0.23.0-beta.1 browser package was checked with Firefox
162.0.2 on Windows x64. The 153, 154, 157 and 159 records are historical.
Source-tree writes remain restricted to marked development targets.

Saving persists only local paths and random IDs, at most ten pairs, in the
current user's `%LOCALAPPDATA%/Fennevia/Setup/targets.json`. Reuse validates the
targets again. Forget/clear never deletes Firefox or a profile. The release
PowerShell console scans registry/common locations and offers the same saved
pairs without requiring the native GUI or worker.

Build on Windows x64 with [Bun 1.5.0](../.bun-version),
[Rust 1.101.0](rust-toolchain.toml) and Visual Studio C++ build tools.
The root and `installer/` use the same Bun version
and separate [root](../bun.lock) and [installer](bun.lock) lockfiles.
Formatting and linting share the root Biome installation. Start in
the repository root with PowerShell 7 and stop if any command fails.

```powershell
$expected = (Get-Content -Raw -LiteralPath .bun-version -ErrorAction Stop).Trim()
$version = bun --version
if ($LASTEXITCODE -ne 0 -or $version -cne $expected) { throw "Unexpected Bun version." }
bun install --frozen-lockfile --ignore-scripts --no-env-file --linker=hoisted --backend=copyfile
Set-Location -LiteralPath installer -ErrorAction Stop
bun install --frozen-lockfile --ignore-scripts --no-env-file --linker=hoisted --backend=copyfile
```

To check the frontend, Rust workspace and debug application locally, run
these commands in `installer/` from a regular user session.

```powershell
bun run verify
cargo fmt --all --check
cargo clippy --locked --workspace --all-targets -- -D warnings
cargo test --locked --workspace
bun run build:native
bun run smoke:native
```

The packaging output must be empty. Packaging downloads the pinned Microsoft
[WebView2 158.0.4370.61 x64 CAB](runtime/webview2.json) on the build host
only, verifies it and all 258 runtime files,
builds both executables, embeds the worker hash in the GUI, and assembles notices
and `INSTALLER-MANIFEST.json`. Repeated builds reuse the verified CAB cache.
The application itself does not download a runtime. Debug builds use an installed
WebView2; distributed builds require the complete fixed runtime. Review
`WEBVIEW2-LICENSE.txt` and `INSTALLER-NOTICES.txt` before use. The proprietary
runtime's redistribution terms are separate from Fennevia's MPL-2.0 license.

[WebView2 159](https://learn.microsoft.com/en-us/microsoft-edge/webview2/release-notes/runtime/159)
requires applications that deploy a fixed runtime outside a Windows-managed
package to set and verify runtime folder permissions on Windows 10 and 11.
The ZIP installer leaves those permissions unchanged. Review that deployment
requirement before upgrading beyond 158. Windows 10 already has a
[permission requirement from version 120](https://learn.microsoft.com/en-us/microsoft-edge/webview2/release-notes/sdk/1-0-2210-55).
If the GUI fails to start, use the [PowerShell console](../scripts/fennevia.ps1).

For a complete release, use the [local packaging commands](../docs/installation.md#local-prerelease)
from the repository root. `build:native` produces a debug build.
`package:native` assembles the distribution and its required
`INSTALLER-MANIFEST.json` before `scripts/build-release.ps1` can build the ZIP.

`scripts/release-preflight.ps1` additionally builds in two independent Cargo
source and Cargo target directories and compares manifests and ZIP bytes. It requires a clean
checkout. Extracted GUI/worker smoke runs only from an unelevated token; elevated
build hosts report `nativeSmokeStatus=not-run` without weakening the GUI guard.
For [personal prereleases](../docs/testing-and-recovery.md#personal-prereleases),
manual GUI/UAC checks are optional unless the change requires them.
Preflight does not publish a release.

Every release build uses the native `FenneviaSetup.exe`. The
[WinForms script](../scripts/fennevia-gui.ps1) remains a manual fallback
in extracted releases. Use each archive's own tools for
[verification and recovery](../docs/installation.md#4-ownership-and-conflicts).

The GUI grants only bounded custom commands to the local window. Paths remain
behind host tokens, and apply consumes a single-use approval bound to source,
target identities and a recomputed plan. Real worker phase/count progress has no
paths; it is advisory and cannot interrupt rollback. All file writes are native.

Only a cleanly rolled-back access-denied attempt, followed by a failed program
write probe, offers **Continue with Windows administrator approval**. Clicking
it starts the fixed worker through UAC. The GUI stays unelevated and another
account's credentials are rejected. No automatic retry follows cancellation.

Unknown results must not be retried blindly. Reopen and inspect the targets.
Incomplete rollback or unacknowledged results leave `.fennevia-transaction-*`
directories; both engines block further writes. Preserve journals, backups,
stashed originals and `result.json` for explicit recovery. The receipt describes
mutation state; it is not permission to delete the journal. Disable/Uninstall
can use valid ownership without a working package source.

The smoke command accepts an optional path to a distributed EXE and checks actual
frontend-ready IPC plus an authenticated, non-mutating worker request. It does
not certify visual/keyboard interaction or secure-desktop UAC. Tests may invoke
PowerShell for cross-engine fixtures; neither shipping executable does so.

Current evidence and unrun manual release checks are in
[`tauri-installer-release-validation.md`](../docs/research/tauri-installer-release-validation.md).
Initial and transaction-only records describe earlier increments. The first
native-installer public prerelease was `0.20.0-beta.1`. See the
[0.23 browser checks](../docs/research/firefox-162-0.23.0-beta.1-release-validation.md)
and the [published 0.22 package record](../docs/research/firefox-162-0.22.0-beta.1-release-validation.md).
