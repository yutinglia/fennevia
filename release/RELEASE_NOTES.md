<!-- SPDX-License-Identifier: MPL-2.0 -->

Fennevia `0.21.0-beta.1` is a Windows x64 prerelease candidate following
[`v0.20.0-beta.1`](https://github.com/yutinglia/fennevia/releases/tag/v0.20.0-beta.1).

- **Customize** shows Firefox's translated names for Find, History, Developer,
  Forget, Zoom, Edit, Firefox View and Mini Window. The palette also uses the
  native Fire Button label when Firefox provides that feature.
- **Downloads** displays a two-bar pause indicator independently of the
  Firefox 162 media resource change. Progress and download actions are unchanged.
- **Installation** includes Firefox 162.0.2 in the tested build list. Keep the
  entire extracted directory together, including the offline WebView2 runtime.
  The unsigned executables may trigger SmartScreen.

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
(Get-FileHash -Algorithm SHA256 .\fennevia-0.21.0-beta.1-windows.zip).Hash.ToLowerInvariant()
```

Extract the whole package and read `INSTALL.md`, `RELEASE-MANIFEST.json`,
`INSTALLER-NOTICES.txt` and `WEBVIEW2-LICENSE.txt`. Run `FenneviaSetup.exe` as a
standard user. Installation needs no Node.js, npm, Rust or PowerShell; the
independent PowerShell console remains available as a backup. Keep the exact
archive for recovery, and use a dedicated Firefox profile.

Exact release evidence and remaining test limits:
[Firefox 162 validation](https://github.com/yutinglia/fennevia/blob/main/docs/research/firefox-162-0.21.0-beta.1-release-validation.md).
See also the [local extension guide](https://github.com/yutinglia/fennevia/blob/main/docs/local-extensions.md).
Manual hardware, accessibility, UAC and account coverage remains incomplete.
See the validation record for the limits of this personal prerelease.
Fennevia uses unsupported privileged Firefox internals and has not completed
an independent security audit.
