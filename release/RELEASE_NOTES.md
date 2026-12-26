<!-- SPDX-License-Identifier: MPL-2.0 -->

Fennevia `0.24.0-beta.1` is a Windows x64 prerelease following
[`v0.23.0-beta.1`](https://github.com/yutinglia/fennevia/releases/tag/v0.23.0-beta.1).

## What's new

- **Preview a tab.** Hover over a tab or focus it with the keyboard to
  see Firefox's own preview. Press Escape to dismiss it. Rapid movement
  between rows keeps the preview anchored. Private windows use text hints.
- **Organize groups by dragging.** Hold one ordinary tab over another
  until the outline appears, then drop to create a group. A quick drop
  still reorders tabs. Drag selected tabs onto a group heading to add
  them, or drag the heading to move the whole group within or between
  windows of the same privacy kind.
- **Keep navigating with the keyboard.** Arrow keys keep focus in the tab
  strip across switches. Opening a tab by keyboard scrolls its button into
  view once. A newer selection cancels any pending focus request.
- **Use Firefox panels.** Open recent history, Firefox View and the native
  sidebar from the shell. Escape works immediately after opening the sidebar.

## Other fixes

- Large sessions reuse unchanged tab rows during restore, switching and
  dragging. Performance still varies with system load.
- Slow edge scrolling keeps moving during a drag, even with groups folded.
  The insertion line stays in the right section when dragging pinned tabs.
  Closing the source tab during a cross-window drag releases the other window.
- Bookmark changes during startup wait for the first page to load.
  A failed refresh releases obsolete subfolders.

## Upgrading from 0.23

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
$zip = ".\fennevia-0.24.0-beta.1-windows.zip"
$expected = (Get-Content -Raw "$zip.sha256").Split()[0]
if ((Get-FileHash -Algorithm SHA256 $zip).Hash -ne $expected) { throw "Checksum mismatch" }
```

Extract the whole package and read `INSTALL.md`, `RELEASE-MANIFEST.json`,
`INSTALLER-NOTICES.txt` and `WEBVIEW2-LICENSE.txt`. Run `FenneviaSetup.exe` as a
standard user. Installation needs no Bun, Rust or PowerShell. The
independent PowerShell console remains available as a backup. Keep the exact
archive for recovery, and use a dedicated Firefox profile.

See the [Firefox 162 validation record](https://github.com/yutinglia/fennevia/blob/v0.24.0-beta.1/docs/research/firefox-162-0.24.0-beta.1-release-validation.md)
and [local extension guide](https://github.com/yutinglia/fennevia/blob/v0.24.0-beta.1/docs/local-extensions.md).
Manual hardware, accessibility, UAC and account coverage remains incomplete.
Fennevia uses unsupported privileged Firefox internals and has not completed
an independent security audit.
