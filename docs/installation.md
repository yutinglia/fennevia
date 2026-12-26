# Installation and Package Lifecycle

[Fennevia Setup](../installer/README.md) is the recommended release installer.
Extract the complete package and run `FenneviaSetup.exe` as a regular user.
Select Firefox and a profile, review the plan, then confirm. The Tauri GUI
automatically verifies the adjacent release package and can also inspect
another extracted release. All six actions use the native worker. The GUI
never starts PowerShell. See the [native validation record](research/tauri-installer-release-validation.md)
for the checks performed and their limits.

The native GUI and `scripts/fennevia.ps1` release console both scan Firefox and
registered profiles and can explicitly save pairs in
`%LOCALAPPDATA%/Fennevia/Setup/targets.json`. Reusing a saved pair revalidates it;
it never restores plan approval or skips default-profile confirmation. Both
tools can forget records and explicitly clear a corrupt list. The CLI remains
usable with explicit targets when no saved file exists. Paths are shown only
on request in the local interface. Saving a pair does not install anything.
The [WinForms script](../scripts/fennevia-gui.ps1) remains a manual fallback
in extracted releases. It does not support shared saved locations.

The package includes its pinned WebView2 runtime and notices. Setup refuses
to start with missing or modified runtime files and never downloads them.
Disable and Uninstall can use ownership even if the Firefox payload is damaged.

This document is the normative Windows-first workflow for installing, updating,
repairing, hard-disabling, re-enabling, and removing Fennevia. Source-tree
development uses an unregistered marker-owned profile and copied Firefox
program. A versioned release uses an explicitly selected Firefox-registered
profile. For scripted installation of a release, pass `-ProfileMode Registered`.
Neither mode selects a default profile or broad target. A dedicated profile
is strongly recommended.

## 1. Source of truth

`package-manifest.json` is the only install inventory. Every entry combines its
`scope` and normalized relative `path` to identify a committed source file:

```text
package-manifest.json
program/
  defaults/pref/fennevia.js
  fennevia.cfg
profile/chrome/fennevia/
  chrome.manifest
  content/
    Bootstrap.sys.mjs
    firefox/
      BridgeBoundary.sys.mjs
    runtime/
      HealthState.sys.mjs
      Logger.sys.mjs
      NativeUi.sys.mjs
      Runtime.sys.mjs
      StartupNativeHide.css
      StartupNativeHide.sys.mjs
      WindowManager.sys.mjs
      WindowShell.sys.mjs
    shell/
      ShellApp.js
      ShellStyles.sys.mjs
      THIRD_PARTY_NOTICES.txt
```

Both engines check the package identity, version, exact inventory, source
hashes and privileged-artifact policy before planning a package write. The
native installer implements these checks in
[`installer-core`](../installer/crates/installer-core/src/package.rs).
PowerShell loads `SecurityChecks.psm1` beside the trusted installer module.
Neither engine executes checks supplied by the package under inspection.

The installed files follow the same relative paths under the chosen program
and profile roots. Hard disable renames `defaults/pref/fennevia.js` to
`fennevia.js.disabled`. Each root also gets a byte-identical
`.fennevia/ownership.json`. Neither parent root nor the profile's general
`chrome/` directory becomes Fennevia-owned.

The release ZIP has two additional inventories. They describe files in the
extracted release directory, outside the installed browser package.

- `INSTALLER-MANIFEST.json` covers `FenneviaSetup.exe`,
  `fennevia-installer-worker.exe`, `INSTALLER-NOTICES.txt`,
  `WEBVIEW2-LICENSE.txt`, `WEBVIEW2-INVENTORY.json` and `WebView2/`.
  The [native validator](../installer/crates/installer-core/src/distribution.rs)
  also checks the runtime against the compiled inventory.
- `RELEASE-MANIFEST.json` covers the native distribution and its manifest,
  the browser package, PowerShell tools and libraries (including WinForms),
  installation guide, license and notices. The
  [release module](../scripts/lib/FenneviaRelease.psm1) defines the exact
  file list and checks the extracted tree.

`RELEASE-MANIFEST.json` records the exact version, annotated tag, source commit
and source archive, archive/checksum names, package-manifest SHA-256, supported
platform, tested Firefox version/BuildID records, compatibility evidence, known
limitations, and every other release file's size and SHA-256. It intentionally
does not contain a recursive self-hash. The release validator rejects an extra,
missing, renamed, reparse-point, changed, credential-like, high-confidence
secret-bearing, or local-machine-path-bearing file.

Check the ZIP against the separately published `.sha256` file before running
anything from it. Obtain both from a trusted release source.
A matching checksum alone cannot establish publisher identity.

`FenneviaInstaller.psm1` loads six [implementation files](../scripts/lib/installer/)
from a fixed ordered allowlist. It does not enumerate or execute arbitrary
`.ps1` files.

## 2. Target and preflight rules

Close all Firefox instances, Browser Console and Browser Toolbox. The native
worker checks for any running `firefox.exe`. The following flags apply to the
scripted PowerShell interface.

- `-FirefoxPath` must explicitly name an existing `firefox.exe` whose sibling
  `application.ini` identifies `Name=Firefox` and provides a version and build
  ID;
- the default `-ProfileMode Development` requires an unregistered profile with
  a valid `.fennevia-dev-profile.json` marker, or the exact profile already
  paired to a valid Fennevia ownership manifest;
- explicit `-ProfileMode Registered` requires `-ProfilePath` to match a path in
  Firefox's current `profiles.ini`/`installs.ini`, or to retain a valid Fennevia
  ownership pair. See [section 4](#4-ownership-and-conflicts) for one-sided recovery.
- program and profile roots must be absolute, canonical, non-overlapping, and
  free of reparse-point ancestors;
- drive roots, user/home roots, AppData roots, Firefox profile collections,
  mode-inappropriate or unregistered profiles, missing targets, wildcards, and
  relative paths are rejected;
- an existing AutoConfig declaration, unknown same-name file, differing
  ownership pair, unexplained hash change, or interrupted transaction stops the
  action before managed-file mutation;
- an incomplete ownership pair blocks install, update, disable, and enable.
  Explicit `Repair` may reconstruct one completely absent side, while explicit
  `Uninstall` may remove only hash-verified content proven by one valid
  survivor, under the strict rules in section 4;
- when `RELEASE-MANIFEST.json` is present, `Install`, `Update`, `Repair`, and
  `Enable` reject Firefox major versions older than the tested baseline (153).
  Firefox 153 and newer may proceed after a compatibility warning. The 0.22
  package lists 153, 154, 157, 159 and 162. Evidence varies by package and
  build. Confirming installation does not guarantee compatibility. `Enable` also
  requires the source digest recorded by ownership. `Disable` and `Uninstall`
  remain available on older or untested Firefox builds for recovery.

The native release worker additionally checks the Firefox executable's
architecture and release channel. Neither tool can tell whether a target
is disposable. For development, use a [marked copy](development-setup.md).
Setup 0.22 shows the tested Firefox majors from the
selected package's verified release manifest. The published 0.21 GUI has
a fixed list. Check the manifest in that release for its compatibility records.

Normal output always substitutes `<FIREFOX_PROGRAM>` and `<FENNEVIA_PROFILE>`.
It does not enumerate unrelated profile files or print absolute paths.

## 3. Preview and execute

The recommended interactive release entry is `FenneviaSetup.exe` at the extracted
archive root. It uses the native Tauri GUI and a separate worker.

1. Run `FenneviaSetup.exe` as a regular user. Elevated startup is rejected.
2. Choose the Firefox program and registered profile. A default profile
   requires separate confirmation.
3. Review the compatibility warning and relative-path plan before applying.
4. If a normal attempt rolls back completely after access denial and a
   separate program-folder write probe also gets access denied, Setup offers
   **Continue with Windows administrator approval**. Confirm again to request
   UAC for the worker under the same account. The GUI stays unelevated.
   Cancelling UAC does not trigger another attempt.

The PowerShell console remains the development entry and the advanced release
host. From an extracted release or the source tree:

```powershell
pwsh -NoProfile -File .\scripts\fennevia.ps1
```

A release tree offers Status, Install, Update, Repair, Disable, Enable, and
Uninstall against an explicitly selected registered profile. A source tree
offers development setup, update, launch, recovery, and teardown against the
marker-owned program copy and `fennevia-dev` profile. The console lists
Firefox builds and registered profile **names** locally, never preselects
Firefox's default profile, shows the release compatibility warning, shows the
redacted plan, and applies only after both acknowledgements with that plan's
`planSha256`. The interactive host is a native
TUI: it enters an alternate screen, redraws in place, and accepts keyboard and
mouse input. Click an action to select it; Esc cancels. Search is a literal
substring filter. Plan and status lines
stay in the same frame instead of scrolling a new menu after every key.
stdin/stdout redirection keeps a numbered fallback menu. Redirected or
non-interactive hosts fail closed.

The commands below remain the scripted API. Set the two variables locally; do
not paste their values into an issue or pull request:

```powershell
$firefox = '<FIREFOX_PROGRAM>\firefox.exe'
$profile = '<FENNEVIA_PROFILE>'
```

Always preview the exact relative operation list first:

```powershell
pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Install `
  -FirefoxPath $firefox -ProfilePath $profile -WhatIf
```

That command uses the Development default. From an extracted release, use the
same explicit targets and opt in to registered-profile handling:

```powershell
pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Install `
  -FirefoxPath $firefox -ProfilePath $profile `
  -ProfileMode Registered -WhatIf
```

To apply the reviewed plan, repeat the matching preview command and remove
only `-WhatIf`. Keep `-ProfileMode Registered` for the registered profile
on this and subsequent operations. The CLI displays the plan again before
asking for confirmation.

`-AcceptPlan` is intended only for an already-reviewed scripted invocation,
including isolated validation. It suppresses the interactive prompt after the
preview but does not bypass plan-digest, target, ownership, hash, process,
transaction, or rollback checks.

Available actions are:

| Action | Contract |
| --- | --- |
| `Install` | Create the exact package and identical ownership pair; repeat is a no-op when source and installed state match |
| `Update` | Replace or remove only previously owned files, add exact new manifest entries, preserve enabled/disabled state, and update both ownership records |
| `Repair` | Reconstruct one completely absent ownership side from one verified survivor and the exact recorded package source; never adopt partial residue or infer a new installation |
| `Disable` | Move only `defaults/pref/fennevia.js` to `fennevia.js.disabled`; it does not need a working manifest or runtime entry |
| `Enable` | Verify every owned file, exact recorded package source, release compatibility, and conflict check before moving the preference back into Firefox's active preference directory |
| `Uninstall` | Remove exact existing owned files and metadata, including from one valid surviving ownership record when its peer and metadata are wholly absent; tolerate already-missing owned files, reject changed present files, and remove only recorded project-created directories that are empty |

Examples use the same explicit targets:

```powershell
pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Update `
  -FirefoxPath $firefox -ProfilePath $profile -WhatIf

pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Repair `
  -FirefoxPath $firefox -ProfilePath $profile -WhatIf

pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Disable `
  -FirefoxPath $firefox -ProfilePath $profile

pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Enable `
  -FirefoxPath $firefox -ProfilePath $profile

pwsh -NoProfile -File .\scripts\fennevia-package.ps1 Uninstall `
  -FirefoxPath $firefox -ProfilePath $profile -WhatIf
```

A plan reports every `CreateDirectory`, `CreateFile`, `ReplaceFile`,
`RemoveFile`, `MoveFile`, and `RemoveDirectoryIfEmpty` operation as a scoped
relative path, every ownership-proven file that will be backed up, and a
deterministic `planSha256`. Transaction-internal stage paths remain represented
by logical backup entries rather than absolute temporary names. Before mutation,
the CLI replans and requires that digest to match the displayed preview; target
or package changes require a new confirmation. `plannedMutationCount=0` means
the requested state already exists. `startupCacheAction=none` is deliberate;
see section 7.

## 4. Ownership and conflicts

The versioned ownership record contains only:

- schema and package identity;
- one installation UUID and package version;
- `enabled` or `disabled` state;
- `sourceManifestSha256` recording the engine's source digest;
- exact logical and installed relative paths with SHA-256 values;
- profile-package directories that this installation actually created.

An update or enable requires every present owned file to match its recorded
hash. Uninstall permits a recorded file to be missing so recovery still works
after a broken or manually removed runtime entry, but it refuses to delete a
present file whose hash changed. Unknown content is never adopted, overwritten,
or recursively removed.

If either ownership record is invalid or the pair differs, stop and investigate.
Do not copy one manifest over the other merely to make the installer proceed.

**Keep the original release ZIP.** In this source tree both engines write
the SHA-256 of `package-manifest.json` on a new installation or Update.
For a release, the preview also binds approval to the exact verified
`RELEASE-MANIFEST.json`. A changed distribution invalidates that approval.

Earlier native releases recorded a combined digest. Recognizing that
digest requires full verification of the original release inventory.
Enable and one-sided Repair preserve the recorded identity. An explicit
Update from a complete pair writes the common format through the normal
two-root transaction. Never edit the records to migrate them.

Use each release's own tools for verification and recovery. Current builds
omit the C# launcher source. The strict inventory checks reject older ZIPs
that include it. Keep those archives intact and extract each release into
its own directory.

For the **published 0.21 ZIP**, use the tool that installed or last updated
the package for Enable and one-sided Repair. Its older tools can reject
each other's source records. See the [original finding](research/codebase-review-0.21.md#installer-recovery).

For a normal release installation with only one valid record, the native
GUI and worker also require current Firefox profile registration. PowerShell
Registered mode can use the surviving record as registration proof.
The remaining source, path and file checks still apply.

A valid one-sided ownership state has two explicit recovery exits. Use `Repair`
only when the exact recorded source is available and the missing side should be
reconstructed. Use `Uninstall` when the installation should be removed,
including when that old source is no longer available. Neither path permits
install, update, disable, or enable to infer a complete pair.

`Repair` is intentionally narrower than install or update:

- exactly one valid ownership record must survive; both absent is
  `FENNEVIA_INSTALL_NOT_INSTALLED` and requires a reviewed clean install;
- Development mode requires the valid project marker. For a release profile,
  apply the registration rules above.
- every survivor-side file and hash must match;
- the supplied package version, manifest hash, logical files, installed paths,
  enabled/disabled state, installation ID, and created-directory record must
  match the surviving record under the engine's ownership checks;
- the missing metadata directory and every missing-side owned file must be
  entirely absent. A partial file set, alternate enabled/disabled preference,
  foreign AutoConfig declaration, retained profile package, or metadata residue
  is rejected rather than overwritten;
- any directory that must be recreated must already be proven as
  project-created by the survivor;
- preview operations are confined to the missing scope and report no backup for
  a clean reconstruction; execution uses the same dual-root transaction,
  digest confirmation, failure rollback, and residue checks as other actions.

A complete valid pair makes `Repair` an `already-complete` no-op. Use `Update`,
not `Repair`, for a newer package. If repair rejects source mismatch or residue,
preserve the state or preview survivor-based `Uninstall`.

One-sided `Uninstall` requires exactly one valid survivor, no metadata residue
on the missing side, and the normal mode-specific marker, registration, or
surviving-ownership proof. It validates every still-present file from both
scopes against that survivor, fails on any hash or path conflict, skips already
missing files, removes only ownership-listed bytes and the surviving ownership
record, and removes only recorded project-created directories that are empty.
It does not read `PackageRoot`, relax collision checks, synthesize the missing
manifest, or adopt unrelated content. If it rejects a changed file or metadata
residue, preserve the state and follow the incident procedure in
`docs/firefox-update-workflow.md`.

## 5. Transaction and rollback model

For a non-empty action, the installer:

1. confirms the selected Firefox program/profile are not running;
2. creates one same-volume sibling `.fennevia-transaction-<UUID>` directory in
   each selected root;
3. writes a transaction ownership marker;
4. stages every new byte sequence and verifies its expected SHA-256;
5. backs up only existing, ownership-proven files and verifies each backup;
6. writes `journal.json` with scoped relative paths, old/new hashes, backup
   names, and pre-transaction existence state;
7. rechecks old hashes and reparse-point ancestors immediately before mutation;
8. applies the displayed operations, using same-volume file replacement where
   available, then verifies committed hashes;
9. removes both marker-owned transaction directories after success.

Any caught failure stops later operations and restores the snapshots. A tested
rollback removes files created by the failed action, restores replaced or moved
owned files, recreates prior directories when needed, and removes newly created
directories only when empty. Recursive deletion is used only for the exact
randomly named transaction root after its marker and complete no-reparse tree
are validated.

## 6. Interrupted-operation recovery

Any `.fennevia-transaction-*` entry blocks every later package action, including
dry run. This is intentional: a power loss or terminated PowerShell process may
have interrupted the transaction outside the normal catch/rollback path.

Do not launch Firefox and do not delete the transaction directory immediately.
For each selected root:

1. preserve a local copy of the transaction directory;
2. verify `transaction.json` and `journal.json` have the same transaction UUID,
   expected scope, schema `1`, and owner `fennevia-installer-transaction`;
3. use only journal-relative paths beneath that journal's selected root;
4. for each file whose `existed` value is `true`, verify the backup SHA-256 and
   restore that backup to the recorded path;
5. for each file whose `existed` value is `false`, remove a current file only if
   its hash matches the corresponding create or move operation's expected hash;
   stop on any mismatch or non-file entry;
6. recreate a directory recorded as previously existing; remove a directory
   recorded as new only if it is empty;
7. compare the two installed ownership records and all listed file hashes;
8. only after recovery is proven, validate that the transaction tree has no
   reparse points and remove that exact marker-owned transaction directory.

If the journal or marker is absent, malformed, mismatched, or insufficient to
prove an exact target, leave the files in place and report the stable error code
plus redacted operation list in issue #4. Never recursively delete a Firefox
program root, profile root, general `chrome/` directory, or guessed parent as a
recovery shortcut.

## 7. Hard disable, uninstall, and startup cache

`Disable` is the first recovery action when the installed runtime or manifest is
broken. It deactivates AutoConfig before that runtime can load and remains
available when another owned package file is missing or the selected Firefox
is older than the tested baseline. Cold-start Firefox after disable and
confirm native Firefox starts with no Fennevia bootstrap record. Repair or
enable on Firefox 153 or newer is allowed after the untested-version warning;
do not treat that acknowledgement as a support promise. Leave an older-than-153
build disabled or absent.

`Uninstall` then removes the exact ownership-listed files that still exist. It
leaves unrelated files below the profile's `chrome/` directory untouched. A
second uninstall is a no-op only when no Fennevia-named residue remains.

The installer never clears Firefox startup cache automatically. Firefox 153.0.4
accepted corrected and removed bootstrap files on the next cold start in Phase
1 without cache clearing. Use this order:

1. close all processes using the selected profile;
2. verify installed files, package state, and ownership records;
3. hard-disable or uninstall and cold-start again;
4. only if a specific stale-code symptom remains, use Firefox's **Clear startup
   cache** action in `about:support` and record before/after evidence.

Do not manually delete arbitrary Firefox cache directories.

## 8. Verification commands

The isolated filesystem suites exercise unsafe paths, collisions, dry-run,
idempotency, hard disable with a missing runtime entry, stale-file update,
one-sided program/profile repair, exact-source enforcement, residue rejection,
repair dry-run and failure rollback,
unrelated-file preservation, permission failure, interrupted-transaction
rejection, preview/execute plan mismatch, rollback, uninstall, redacted CLI
output, registered-profile opt-in, release-tree tampering, Firefox-major
rejection, and unsupported-build recovery in both supported PowerShell
runtimes:

```powershell
pwsh -NoProfile -File .\tests\installer.Tests.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\installer.Tests.ps1
pwsh -NoProfile -File .\tests\fennevia-gui.Tests.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\fennevia-gui.Tests.ps1
pwsh -NoProfile -File .\tests\release-installer.Tests.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\release-installer.Tests.ps1
pwsh -NoProfile -File .\tests\release-packaging.Tests.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\release-packaging.Tests.ps1
```

For installer recovery validation, use the extracted package on a marked test
pair. This checks the actual packaged files.

```powershell
pwsh -NoProfile -File .\tests\firefox-release-recovery.ps1 `
  -FirefoxPath '<COPIED_FIREFOX_PROGRAM>\firefox.exe' `
  -ProfilePath '<FENNEVIA_DEV_PROFILE>' `
  -PackageRoot '<EXTRACTED_RELEASE_ROOT>'
```

The current `package-manifest.json` lists 16 source-installed files,
two program files and 14 exact profile artifacts (the manifest, bootstrap, one
generated private bridge ESM, seven runtime modules, one first-paint hide
stylesheet, and three generated shell files). Each root also receives its byte-identical installer ownership record;
those metadata files are generated by the installer and are not package source
entries.
`.gitattributes` fixes AutoConfig/default/manifest files to CRLF and privileged
`.mjs`, `.js`, `.css`, and notice files to LF so the committed SHA-256 values remain
stable on Windows and non-Windows checkouts. Do not recompute hashes from an
unintended line-end conversion; normalize the source according to that contract
first. Run `bun run build` before package preview whenever frontend/Firefox
source or build configuration changes; the command rebuilds the exact shell and
bridge directories and synchronizes package hashes.

### Local prerelease

Use the [personal prerelease checklist](testing-and-recovery.md#personal-prereleases).
Reuse an already verified package when its inputs match. To make a new
one, start at the clean repository root in PowerShell 7 with the pinned
[toolchains](../installer/README.md) and dependencies installed. Each run
uses fresh directories. Packaging verifies the inventory and checksum.

```powershell
$run = Get-Date -Format yyyyMMdd-HHmmss
$native = Join-Path $PWD "installer/out/$run"
Push-Location installer -ErrorAction Stop
try {
  bun run package:native $native
  if ($LASTEXITCODE -ne 0) { throw "Native packaging failed." }
} finally {
  Pop-Location
}
pwsh -NoProfile -File .\scripts\build-release.ps1 `
  -OutputDirectory ".release/$run" -NativeInstallerDirectory $native
```

Use `scripts/verify-release.ps1 -PackageRoot <EXTRACTED_RELEASE_ROOT>` to
check an extracted copy. Keep the ZIP and checksum for recovery.

### GitHub publication

GitHub runs the full preflight automatically. It installs pinned dependencies,
checks the project and installer, builds the native executables twice in
independent directories, compares ZIPs and manifests, validates the checksum
and tests extraction into a path containing spaces and Unicode. To rehearse
locally with an existing annotated tag on HEAD, use PowerShell 7.4 or later.

```powershell
$tag = "v" + (Get-Content -Raw package.json | ConvertFrom-Json).version
$output = Join-Path ([IO.Path]::GetTempPath()) ("fennevia-preflight-" + [guid]::NewGuid())
pwsh -NoProfile -File .\scripts\release-preflight.ps1 `
  -OutputDirectory $output -ExpectedTag $tag -RequireAnnotatedTag
```

Native frontend/worker smoke requires an unelevated token. On elevated build
hosts (including GitHub-hosted Windows runners), preflight reports
`nativeSmokeStatus=not-run` and `reason=elevated-build-host`. It still verifies
both archive builds and extracted inventories. Keep the GUI's elevated-startup
guard enabled. Use an unelevated host when testing the GUI.

The output directory must be empty and the Git tree must be clean. The tag must
be an annotated tag resolving to `HEAD`. GitHub checks the tag's commit with
[CodeQL](development-workflow.md#codeql) in parallel with the first Windows
preflight. A failed scan or blocking finding stops publication before a draft
is created. A local preflight alone does not run CodeQL. After both checks
pass, the publication job repeats the preflight on that same commit,
creates a draft with only the ZIP and checksum, compares
GitHub's reported `sha256:` digests, then publishes and downloads the assets for
one final comparison. Draft discovery tolerates only a bounded release-list
visibility delay and still fails on duplicate matches or unexpected assets. A
manually dispatched rehearsal defaults to `publish=false`. If draft creation or
remote verification fails, inspect the still-draft release and explicitly
delete it before retrying; never silently reuse unknown assets.

Real installer lifecycle checks use the marker-owned profile and copied program,
include cold starts after install and uninstall, and finish with no Fennevia files,
logs or running test process. The current observed matrix is maintained in
`docs/testing-and-recovery.md` and
`docs/research/fennevia-installer-validation.md`.
