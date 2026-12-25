<!-- SPDX-License-Identifier: MPL-2.0 -->

Fennevia `0.22.0-beta.1` is a Windows x64 prerelease following
[`v0.21.0-beta.1`](https://github.com/yutinglia/fennevia/releases/tag/v0.21.0-beta.1).

- **Tabs** remain clickable and movable after a drag passes through another
  window without dropping.
- **Extensions** open their popups on the visible button, including items
  in the unified and overflow lists. Firefox still handles click-only actions.
- **Setup** checks the complete offline WebView2 inventory and validates
  Windows private-directory permissions more strictly. The Rust installer
  replaces the retired C# launcher. PowerShell recovery remains available.
- **Development** now uses Bun, TypeScript 7 and Biome. The extension test
  tools pass data separately from executable scripts.

**Upgrading from 0.21:** Keep the old ZIP for recovery. Extract the new ZIP
into a separate empty folder, close all Firefox processes and run the new
`FenneviaSetup.exe` as a standard user. Select the same Firefox and
profile, preview **Update**, and confirm the plan. Keep each release's
files together. Windows SmartScreen may warn about the unsigned executables.

Local extension restoration uses Firefox's native temporary installation, not
permanent unsigned installation. It may repeat `runtime.onInstalled` instead of
`runtime.onStartup`; a third-party extension may reopen its welcome page or reset
its own data. Known same-ID conflicts are rejected, but concurrent installation
by another tool can still be replaced by an already-started Firefox operation.
Only trust packages from authors you trust. Signing policy and private access are
unchanged; signed packages can still use Firefox's normal installation.

Automated validation covers stock Firefox **162.0.2**, BuildID
`20261218144139`, on Windows x64. Firefox 153/154/157/159 evidence is historical.
The installer accepts release-channel Firefox 153+ with its explicit compatibility
warning. This is not a stable, cross-platform or all-extensions compatibility
promise. Linux, macOS, ESR, Beta and Nightly remain outside scope.

Download the Windows ZIP and matching checksum, then compare the first checksum
field with:

```powershell
$zip = ".\fennevia-0.22.0-beta.1-windows.zip"
$expected = (Get-Content -Raw "$zip.sha256").Split()[0]
if ((Get-FileHash -Algorithm SHA256 $zip).Hash -ne $expected) { throw "Checksum mismatch" }
```

Extract the whole package and read `INSTALL.md`, `RELEASE-MANIFEST.json`,
`INSTALLER-NOTICES.txt` and `WEBVIEW2-LICENSE.txt`. Run `FenneviaSetup.exe` as a
standard user. Installation needs no Bun, Rust or PowerShell. The
independent PowerShell console remains available as a backup. Keep the exact
archive for recovery, and use a dedicated Firefox profile.

Exact release evidence and remaining test limits:
[Firefox 162 validation](https://github.com/yutinglia/fennevia/blob/main/docs/research/firefox-162-0.22.0-beta.1-release-validation.md).
See also the [local extension guide](https://github.com/yutinglia/fennevia/blob/main/docs/local-extensions.md).
Manual hardware, accessibility, UAC and account coverage remains incomplete.
See the validation record for the limits of this personal prerelease.
Fennevia uses unsupported privileged Firefox internals and has not completed
an independent security audit.
