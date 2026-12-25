<!-- SPDX-License-Identifier: MPL-2.0 -->

# Install and recover a Fennevia Windows release

This archive contains a prebuilt Fennevia package. Ordinary installation does
not require Bun or a build toolchain. Fennevia runs privileged code and relies on Firefox
internals. Automated browser checks cover Firefox 162.0.2 on Windows x64.
153, 154, 157 and 159 retain historical evidence. Later Firefox
versions may break the shell. If you confirm install on a newer version, there
is no promise that everything will work. Keep this archive for later recovery.

## Before installation

1. Download both the Windows ZIP and its `.sha256` file from the same GitHub
   Release.
2. In PowerShell, verify the archive before extracting it:

   ```powershell
   $expected = (Get-Content -Raw .\fennevia-<VERSION>-windows.zip.sha256).Split()[0]
   $actual = (Get-FileHash -Algorithm SHA256 .\fennevia-<VERSION>-windows.zip).Hash.ToLowerInvariant()
   if ($actual -cne $expected) { throw "Fennevia release checksum mismatch." }
   ```

3. Extract the ZIP to a local directory. Review `RELEASE-MANIFEST.json`, this
   file, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `INSTALLER-NOTICES.txt` and
   `WEBVIEW2-LICENSE.txt`. The last two apply to packages with the native GUI.
4. Close all Firefox windows, Browser Console and Browser Toolbox. The native
   worker checks for running Firefox processes across installations.
5. Explicitly identify `firefox.exe` and one Firefox profile. Fennevia never
   selects a default. A dedicated profile created through `about:profiles` is
   strongly recommended. The profile must be listed in Firefox's
   `profiles.ini`; do not pass the profile collection directory itself.
6. Start `FenneviaSetup.exe` as a regular user. The GUI rejects elevated
   startup. If a write needs administrator approval, follow the retry
   instructions below.

Keep path values local. Do not paste them into issues or logs:

```powershell
$firefox = '<FIREFOX_PROGRAM>\firefox.exe'
$profile = '<FIREFOX_PROFILE>'
```

## Use local extensions

After installation, open **Customize → Local extensions**. Choose a Firefox-compatible
folder or XPI/ZIP with a root `manifest.json` and a fixed author-provided Gecko ID,
review the requested access, and confirm. Fennevia keeps a managed copy and restores
enabled entries at normal startup; moving the original download does not affect it.
Use the same page to disable, reload, explicitly update or remove an entry.

The first version accepts ordinary paths on the Windows system drive only.
Chrome CRX packages and Chrome-only APIs are not converted. This uses Firefox's
temporary addon runtime: `runtime.onInstalled` may repeat and an extension may
reopen its welcome page or reset its own data. Known same-ID conflicts are rejected,
but another tool's simultaneous installation can still be replaced by an already
started Firefox operation. Trust the author before adding a package. Signing policy,
blocklists and private access remain Firefox-owned; signed XPI packages can use
Firefox's normal permanent installation.

To stop automatic restoration before startup, set the profile preference
`fennevia.localExtensions.enabled` to `false` while Firefox is closed. Disable or
remove active entries through the management page or Firefox. Preserve corrupt
managed state for inspection; do not edit Firefox's addon databases or storage.
Further instructions: https://github.com/yutinglia/fennevia/blob/main/docs/local-extensions.md.

## Preview, install, and update

The recommended interactive entry is `FenneviaSetup.exe` in this directory.
The native Tauri GUI uses the bundled fixed
WebView2 runtime offline; keep the whole extracted directory together. It needs
no Bun, Rust, .NET or PowerShell. Review the included Microsoft WebView2
license terms before use. A missing runtime fails closed without downloading it.
Select `firefox.exe` and one registered profile **by name**, acknowledge the
Firefox 153/154/157/159/162 testing warning, then confirm the relative-path plan. The
selected default profile requires a separate confirmation. If an attempt rolls
back because the program folder needs administrator access, choose **Continue
with Windows administrator approval**. Only the native worker is elevated;
the GUI stays at normal privilege. Use the same Windows account. The GUI never starts Firefox automatically.

Use **Save these locations** to remember the pair locally. On later runs choose
the saved pair, recheck it and preview again. The saved file is shared with the
PowerShell console, not with other Windows accounts. Forgetting removes only
the preference record, never Firefox or a profile.

The PowerShell console remains available:

```powershell
pwsh -NoProfile -File .\scripts\fennevia.ps1
```

The console lists local Firefox builds and registered profile **names**, never
preselects Firefox's default profile, shows the Firefox 153/154/157/159/162 testing
warning, shows the redacted plan, and applies only after both confirmations.
The interactive host redraws in place and accepts
mouse clicks. It runs without Bun. If stdin is redirected,
use the scripted commands below.

The console scans per-user/per-machine Firefox registry entries and common
installation folders. After target selection it offers to remember the pair;
later runs offer saved pairs first. The saved-locations menu can forget records
or explicitly clear a corrupt list. Windows PowerShell 5.1 can also run
`powershell -NoProfile -File .\scripts\fennevia.ps1`. Scripted invocations below
continue to accept explicit targets without reading saved choices.

Always preview the complete relative-path plan first:

```powershell
pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Install `
  -FirefoxPath $firefox -ProfilePath $profile `
  -ProfileMode Registered -WhatIf
```

After reviewing the plan, repeat without `-WhatIf` and approve the displayed
mutation. `-AcceptPlan` is only for an already reviewed scripted invocation; it
does not bypass path, ownership, hash, compatibility, transaction, or rollback
checks.

To move from an earlier installed release to this extracted release, retain the
same explicit targets and preview `Update`:

```powershell
pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Update `
  -FirefoxPath $firefox -ProfilePath $profile `
  -ProfileMode Registered -WhatIf
```

An update refuses modified owned files, a mismatched ownership pair, Firefox
older than the tested baseline, or a release tree whose recorded bytes changed.

## Hard disable, repair, enable, and uninstall

Keep the original ZIP and use its own tools for verification and recovery.
Extract each release separately. Current tools reject older inventories
that include the retired C# launcher source.

Setup and PowerShell use the browser package manifest
to identify new installations. Older native records can require the exact
original release, including the release manifest. Repair or Enable preserves
that identity. A reviewed Update with both records present migrates the pair.
Never edit ownership files to force a match.

If the profile is no longer registered and only one record survives, Setup
refuses to proceed. Preserve that record. With the explicit targets above,
PowerShell can preview the two recovery options. Use Repair only with the
matching original package. Uninstall removes the verified installation.

```powershell
pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Repair `
  -FirefoxPath $firefox -ProfilePath $profile -ProfileMode Registered -WhatIf
pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Uninstall `
  -FirefoxPath $firefox -ProfilePath $profile -ProfileMode Registered -WhatIf
```

Choose one action and review its plan before removing `-WhatIf`. Stop if
the tool reports a conflict, unexpected residue or altered files.

Hard-disable Fennevia before investigating a broken runtime or Firefox update:

```powershell
pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Disable `
  -FirefoxPath $firefox -ProfilePath $profile `
  -ProfileMode Registered -WhatIf
```

Then apply the reviewed `Disable` plan and cold-start Firefox. Disable only
moves the ownership-proven AutoConfig preference and does not need a functioning
Fennevia bundle.

If Firefox removed one complete side of an otherwise valid installation, the
exact original release may preview `Repair`. Repair never adopts partial
residue, a different release, or modified files. Repair and enable reject
Firefox older than 153. Firefox 153 and newer majors may proceed after
the testing warning; confirming that warning is not a support promise.

If exactly one valid ownership record survives but the exact old release is no
longer available, preview `Uninstall` instead. It does not read package bytes:
it verifies every still-present ownership-listed file, rejects modified files
or missing-side metadata residue, and removes only those proven bytes, the
surviving ownership record, and recorded empty directories.

After a verified repair or update, preview and apply `Enable`. Enable requires
the exact package source recorded by ownership and rechecks Firefox
compatibility.

To remove Fennevia, preview and apply `Uninstall` with the same explicit targets.
Uninstall removes only ownership-listed files and empty project-created
directories; unrelated profile `chrome` content remains untouched. A valid
single surviving ownership record remains sufficient for this narrow cleanup.

## Interrupted operation and emergency fallback

An unexpected `.fennevia-transaction-*` directory blocks every later action.
Do not delete it blindly or launch the selected Firefox. Preserve it and follow
the relative-path journal recovery procedure in the source documentation at
`docs/installation.md` for this release tag.

If Firefox is already running and the custom shell is unhealthy, press
`Ctrl+Alt+Shift+F12` to request the Svelte-independent native-UI fallback. If
that is unavailable, close Firefox and use the installer `Disable` action.

The installer never clears startup cache automatically. Only use Firefox's
**Clear startup cache** action after verified installed bytes and a reproduced
stale-code symptom.

## Source and notices

`RELEASE-MANIFEST.json` records the exact source repository, annotated tag,
commit, package-manifest digest, complete release-file digests, supported
platform scope, Firefox build, compatibility evidence, and known limitations.
The corresponding preferred source is available from the tag archive named in
that manifest. Fennevia is MPL-2.0; bundled third-party material keeps the terms
and notices identified in `THIRD_PARTY_NOTICES.md` and the installed runtime
notice.
