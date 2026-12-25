<!-- SPDX-License-Identifier: MPL-2.0 -->

Fennevia `0.23.0-beta.1` is a Windows x64 prerelease following
[`v0.22.0-beta.1`](https://github.com/yutinglia/fennevia/releases/tag/v0.22.0-beta.1).

## What's new

- **Tab groups.** Create a group from the tab menu. Right-click the heading
  to edit it in Firefox. Preview a folded group and pick a tab without
  expanding the list. Drop one ordinary tab on a highlighted heading to
  add it to that group.
- **Split view.** Start a split from the address popup, select either pane,
  reverse the pair from the tab menu or separate it. Drag either side
  between two windows of the same kind to move the pair together.
- **Tab ordering.** Move selected tabs to the start or end of their section
  with `Ctrl+Shift+Home` or `Ctrl+Shift+End`. Drag previews include the
  other half of a selected split.
- **Address bar.** Press `Ctrl+L` for page bookmarking, tab search and
  Firefox's clean-link copy command. Modified Enter follows Firefox's
  destination rules. Sponsored suggestions carry a visible label.
- **Navigation.** Right-click Back or Forward for the current tab's history.
  Open the native VPN panel to check connection status.

## Upgrading from 0.22

Keep the old ZIP for recovery. Extract the new ZIP
into a separate empty folder, close all Firefox processes and run the new
`FenneviaSetup.exe` as a standard user. Select the same Firefox and
profile, preview **Update**, and confirm the plan. Keep each release's
files together. Windows SmartScreen may warn about the unsigned executables.

Local extension restoration uses Firefox's native temporary installation.
It may repeat `runtime.onInstalled` instead of `runtime.onStartup`. A third-party
extension may reopen its welcome page or reset
its own data. Known same-ID conflicts are rejected, but concurrent installation
by another tool can still be replaced by an already-started Firefox operation.
Only trust packages from authors you trust. Signing policy and private access are
unchanged. Signed packages can still use Firefox's normal installation.

Automated validation covers stock Firefox **162.0.2**, BuildID
`20261218144139`, on Windows x64. Firefox 153/154/157/159 evidence is historical.
The installer accepts release-channel Firefox 153+ with its explicit compatibility
warning. Linux, macOS, ESR, Beta and Nightly remain outside scope.

## Verify your download

Download both files into the same directory and run this check in PowerShell.

```powershell
$zip = ".\fennevia-0.23.0-beta.1-windows.zip"
$expected = (Get-Content -Raw "$zip.sha256").Split()[0]
if ((Get-FileHash -Algorithm SHA256 $zip).Hash -ne $expected) { throw "Checksum mismatch" }
```

Extract the whole package and read `INSTALL.md`, `RELEASE-MANIFEST.json`,
`INSTALLER-NOTICES.txt` and `WEBVIEW2-LICENSE.txt`. Run `FenneviaSetup.exe` as a
standard user. Installation needs no Bun, Rust or PowerShell. The
independent PowerShell console remains available as a backup. Keep the exact
archive for recovery, and use a dedicated Firefox profile.

See the [Firefox 162 validation record](https://github.com/yutinglia/fennevia/blob/v0.23.0-beta.1/docs/research/firefox-162-0.23.0-beta.1-release-validation.md)
and [local extension guide](https://github.com/yutinglia/fennevia/blob/v0.23.0-beta.1/docs/local-extensions.md).
Manual hardware, accessibility, UAC and account coverage remains incomplete.
Fennevia uses unsupported privileged Firefox internals and has not completed
an independent security audit.
