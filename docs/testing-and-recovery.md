# Testing and Recovery

## Personal prereleases

Starting with `0.21.0-beta.1`, use this checklist for personal Windows x64
prereleases, including those published through GitHub (ADR-100).

1. **Check the change.** Use a passing Windows CI run or the corresponding
   local checks for a local build. For a shell change or a new Firefox build,
   start the shell on a marked copy and check the affected behavior and native
   fallback. For installer changes, check the affected transaction and recovery.
   Reuse results when the relevant code, packaged bytes and environment match.
2. **Verify the package.** Use the clean-tree [packaging steps](installation.md#local-prerelease)
   and check the manifest and ZIP checksum. For a local copy, one verified
   build is enough. No GitHub run, tag or publication is needed for local use.
   For publication, require green CI and the existing annotated-tag workflow.
   Let the workflow perform its own double builds and digest checks.
3. **Report briefly.** Give the version, relevant results and material gaps.
   A short release note or existing test record is enough. Group optional
   checks as `not run` without a separate waiver or per-row sign-off.

The full matrices below are references for this path. Manual UAC, clean
machines, DPI, screen readers, hardware, third-party accounts, repeated
performance runs and unrelated failure cases are optional unless needed for
the change or an explicit claim. Never skip a triggered security review,
its required tests, or a known regression in the affected path. A failed
required check blocks release. Do not infer new support from installation.

Use full qualification for stable releases, broader distribution, or an
explicit request for the full matrix. The detailed release requirements
below describe that qualification unless they protect a specific boundary
or are enforced by CI or packaging. The 0.19 and 0.20 exceptions remain
historical. No policy change authorizes publication.

## Local extensions (ADR-098, released in 0.20)

For local extension changes, start with the state-machine tests.

```powershell
bun --no-install --no-env-file test --isolate --timeout=15000 ./tests/local-extensions.test.mjs
```

The [Windows browser checks](development-workflow.md#windows-ci) include
the root suite and Windows PowerShell 5.1. The state-machine tests
cover consent/cancel, registry validation, conflicts/races, interrupted updates,
late completion, external changes, disposal and restart intent.

Focused real-Firefox commands and results are in
[Firefox 159 implementation validation](research/firefox-159-local-extension-implementation.md).
Use fresh marker-owned profiles and an unmodified marker-owned program copy for
each harness; never substitute a normal profile. The test transport starts only
that program, permits chrome automation only in that child environment, uses
loopback Marionette and restores test picker factories. Test fixtures do not ship.

For the startup test, use an installed, disposable marker-owned pair.

```powershell
bun --no-install --no-env-file ./tests/firefox-local-extensions-startup.mjs `
  --firefox '<COPIED_FIREFOX>' --profile '<MARKED_PROFILE>'
```

The test confirms import through the actual shell, restarts through AutoConfig
without manually importing Bootstrap, removes the fixture through confirmation,
and checks that removal survives a third process. It reads the existing test
transport port without changing preferences, and leaves its bounded source fixture
in the disposable profile for inspection.
The second process closes the original browser window and performs removal from
a later window. Add `--interrupt-install` to request shutdown immediately after
the native addon appears, before waiting for the UI transaction to settle; the
next boot must restore it or retain an explicit interrupted checkpoint, never
hang on an orphaned window-global I/O promise.

For full qualification additionally verify cold AutoConfig restoration, second normal/private
windows, safe start, Troubleshoot Mode, native fallback, simultaneous native
installs, interrupted I/O and shutdown, unknown/corrupt registry recovery, no Console
exceptions, native picker, both locales, keyboard/focus, narrow/high-DPI/forced
colors and third-party lifecycle compatibility. Keep each unrun row explicit;
focused fixture evidence does not replace the full release matrix.

Recovery: disable automatic restoration with `fennevia.localExtensions.enabled=false`
before restart; use native Firefox management for active addons. Interrupted updates
keep the old generation for explicit retry. Corrupt state is preserved; stop Firefox
and back up the dedicated `fennevia/local-extensions` directory before manually
moving it aside and re-adding trusted packages. Never repair by editing Firefox
addon databases or storage. See [user instructions](local-extensions.md).

## Native installer

Start in a clean checkout with both dependency trees installed as described
in the [installer guide](../installer/README.md). Run the following checks in
`installer/` and stop if any command fails. Build the frontend before Cargo
because the native host embeds its output. Confirm that Git tracks the
inventory before regenerating it and comparing the result.

```powershell
bun run verify
cargo fmt --all --check
cargo clippy --locked --workspace --all-targets -- -D warnings
cargo test --locked --workspace
cargo build --locked --workspace
$inventory = '../docs/dependency-reviews/tauri-installer-lock-inventory.json'
git ls-files --error-unmatch -- $inventory
bun --no-install --no-env-file ./scripts/dependency-inventory.mjs
git diff --exit-code -- $inventory
```

The full [Windows job](development-workflow.md#windows-ci) installs the
pinned Rust toolchain and runs these checks. For a local debug build, run
`bun run build:native` and `bun run smoke:native` in `installer/` from an
unelevated session. The smoke test checks native WebView readiness and
authenticated, non-mutating worker IPC. Interaction tests remain separate.
CI runs the root, frontend and PowerShell tests as well.

The native transaction tests execute all six lifecycle actions on disposable
synthetic roots, inject faults after each operation and between replacement
renames, and compare the original file/directory tree after rollback. They also
exercise stale plans, hardlink rejection, unacknowledged-result retention,
single-use consent, profile locks, and two-way PowerShell 5.1/7 lifecycle actions
with shared writer locks. These cross-engine tests require both PowerShell
versions in the Windows development/CI environment. The shipping executables
run independently. The [cross-engine tests](../installer/crates/platform-windows/src/transaction_tests.rs)
cover both a development fixture and a synthetic release containing the
real browser package, with fake Firefox and GUI executables. The release
case passes through worker preparation and exercises both directions of
Enable and one-sided Repair, changed-source refusal, stale approvals and
migration of earlier native ownership records on Update. For qualification,
repeat with the exact extracted package on an isolated pair.

Additional gates cover full release inventories, fixed runtime hashes, Firefox
x64/channel rejection, shared saved-location restart and CAS behavior in PS 5.1/7,
and real copied-Firefox file transactions. Follow the [local packaging steps](installation.md#local-prerelease).
From the repository root, test the resulting executable in an unelevated session
using the same `$native` output path.

```powershell
bun --no-install --no-env-file ./installer/scripts/smoke-native.mjs (Join-Path $native FenneviaSetup.exe)
```

Release preflight builds native binaries in two separate source/target
directories and compares the complete ZIP and manifests.
It runs extracted native smoke only with an unelevated Windows token. Elevated
build hosts, including GitHub-hosted Windows runners, report
`nativeSmokeStatus=not-run` and `reason=elevated-build-host`; the GUI continues to
reject elevated startup. Record the exclusion. Full qualification still covers unelevated GUI and real UAC.
Never publish with `TestAllowDirtySource`; that switch is only for local fixtures.

Native UAC accept/cancel/different-account flows, exhaustive renderer permission
attacks, killed-worker/power-loss recovery, physical disk-full and ACL-race
injection, running/restarting real Firefox, clean-machine launch, network capture,
screen-reader/DPI/keyboard flows and the complete matrix are full-qualification
checks. Current evidence is in `docs/research/tauri-installer-release-validation.md`;
initial and transaction-only records remain historical. No release publication
or new Firefox compatibility evidence is implied by installer file tests.

For unknown results, reopen and inspect before forming new consent. Preserve
`.fennevia-transaction-*` folders when present. `journal.json` describes original
file snapshots and planned operations; `backup-*.bin` stores content snapshots,
`undo-*.bin` and `directory-*` may retain original filesystem objects, and
`result.json`, when present, records committed/rolled-back state before cleanup.
Never infer successful rollback from a missing final GUI response. Both engines
block residual transactions; do not delete their folders to bypass that guard.

This document defines the **current** test and recovery contract for Fennevia.
Exact historical command output, first causal failures, and milestone-specific
Firefox evidence remain in `docs/research/`. Do not rewrite those records when a
later ADR supersedes their production architecture.

## Everyday checks

Use [focused checks](development-workflow.md#everyday-work) locally.
The [Windows CI rules](development-workflow.md#windows-ci) select focused
checks for documentation-only changes. Browser and full runs check formatting,
lint, types, unit tests with 80% line and function coverage floors on
loaded `src/app` and `src/firefox` modules, static PowerShell suites,
dependency inventory, deterministic build, committed generated artifacts
and the production-artifact scan. Both run Rust contract tests. Full runs
also verify the installer frontend, workspace and native build.
To reproduce the root checks locally, run `bun run verify` and the
fixed-list suite under Windows PowerShell 5.1.
Do not add tests whose only purpose is to satisfy the coverage floor.

Use the [personal prerelease checklist](#personal-prereleases) for owner
builds. Sections 4–7 and 12 are the full qualification matrix. Security,
privacy, fail-open and native-UI ownership rules remain in force. Changing
them requires explicit owner approval recorded in the current documents.

### Historical exceptions

On 2026-10-01 the owner explicitly approved the `0.19.0-beta.1` prerelease
after successful CI with the remaining manual/hardware checks recorded as
`not run`. This one-time exception covers assistive technology, high-DPI/system
colors, device/account/extension coverage, GUI/UAC, and physical
cross-application pointer scenarios. The exact unrun rows and completed
automated evidence are in
`docs/research/firefox-157-0.19.0-beta.1-release-validation.md`. It does not
change safety, privacy, fail-open, native-UI ownership, platform support, or
the release contract for subsequent versions.

On 2026-11-09 the owner separately approved the `0.20.0-beta.1` prerelease
exception: “核准本次例外並發布”, conditional on final CI passing. The candidate's
completed automated evidence and exact unrun manual/hardware/UAC, clean-machine,
network-capture, physical interruption/ACL, accessibility/DPI/input and real
account/extension/permission/early-network rows are recorded in
`docs/research/firefox-159-0.20.0-beta.1-release-validation.md`. Those rows stay
`not run`. This exception applies only to that release and does not relax product
safety/privacy/fail-open/native-UI rules or create new platform support.

## Focused regression checks

Run these from the root with the pinned toolchain after a layout, popup,
lifecycle or recovery change. For installer source identity, use the
[installer suite](#native-installer) as well.

```powershell
bun --no-install --no-env-file test --isolate --timeout=15000 `
  ./tests/firefox-toolbar-widgets.test.mjs `
  ./tests/toolbar-widgets-state.test.mjs `
  ./tests/customize-layout-v2.test.mjs `
  ./tests/frontend-smoke.test.mjs
bun --no-install --no-env-file test --isolate --timeout=15000 `
  ./tests/tab-strip.test.mjs `
  ./tests/tab-strip-interactions.test.mjs `
  ./tests/i18n.test.mjs
bun --no-install --no-env-file test --isolate --timeout=15000 `
  ./tests/panel-layout.test.mjs `
  ./tests/panel-context-menu.test.mjs `
  ./tests/edge-surfaces.test.mjs
bun --no-install --no-env-file test --isolate --timeout=15000 `
  ./tests/bookmark-state.test.mjs `
  ./tests/local-extensions.test.mjs `
  ./tests/shell-hosts.test.mjs
```

The component smoke test renders the active Svelte components locally and
checks initial labels, controls, nested layouts and dialog markup. The tab
interaction tests exercise focus, keyboard and drag geometry. The widget
tests cover capability loss and private-window exclusion even when a saved
placement still has a live native node.
The popup tests cover each edge, replacement, early close, overlapping
owners and disposal. The lifecycle tests inject a late bookmark response,
a failed extension disable, shutdown during registry read and partial
window setup failures. Retain real browser checks for changes to native
behavior, accessibility and fallback.

## 1. Current validated baseline

The [0.24.0-beta.1 feature tree](research/firefox-162-0.24.0-beta.1-release-validation.md)
passed 765 root tests. Browser checks used a Windows x64 copy of
Firefox 162.0.2 (BuildID `20261218144139`) and a marker-owned profile.
The [preview, group and widget probes](#source-checkout-previews-group-dragging-and-firefox-widgets)
exercise the new controls. [Keyboard focus checks](#synthetic-tab-performance)
passed at 100, 500 and 1,000 tabs. The earlier
[0.23 SessionStore rehearsal](research/firefox-162-0.23.0-beta.1-release-validation.md)
confirmed that a grouped split pair survived a restart with both panes
pending. Activating one pane loaded both when the frontend was absent.

[Fennevia 0.22.0-beta.1](https://github.com/yutinglia/fennevia/releases/tag/v0.22.0-beta.1)
was checked with stock Firefox 162.0.2 on Windows x64 (BuildID `20261218144139`).
The [validation record](research/firefox-162-0.22.0-beta.1-release-validation.md)
covers the extension popups, cross-window drag, installation and recovery,
published hashes, CI and remaining manual checks under the
[personal prerelease checklist](#personal-prereleases).

Run the extension probes on separate fresh, marked profiles. Verify the
Marionette argument boundary in `tests/local-extension-probes.test.mjs` and
the Windows private-directory checks in `fennevia-platform-windows`.
The patched WebView2 crate has a separate library test suite outside the
workspace. Run it from a disposable copy when changing that patch.

The [0.21 record](research/firefox-162-0.21.0-beta.1-release-validation.md)
covers the Firefox 162 transition. The [0.20 record](research/firefox-159-0.20.0-beta.1-release-validation.md)
covers Firefox 159.0.1 and its manual-test exception.

### Source checkout page and tab checks

Use the built package installed in an isolated Firefox copy with a fresh
marker-owned profile, default layout, native bookmark editor and split view
enabled. Close the copy before starting. Set `$devFirefox` to its executable
and `$devProfile` to the marked profile directory. Run one mode per process.

```powershell
foreach ($mode in @(
    '--navigation-keys-probe', '--page-actions-probe', '--history-menu-probe',
    '--tab-organization-probe', '--tab-drag-pass-probe',
    '--group-workflows-probe', '--split-transfer-probe'
)) {
    bun --no-install --no-env-file ./tests/firefox-window-lifecycle.mjs `
        --firefox $devFirefox --profile $devProfile $mode
    if ($LASTEXITCODE) { throw "Firefox check failed for $mode" }
}
```

The probes use fixture tabs and synthesized gestures. The page check
opens the real bookmark editor, cancels the new bookmark, starts tab
search, creates a split and checks copy availability. It leaves the system
clipboard untouched. Test the native copy command with a fake owner in
`tests/firefox-urlbar-coverage.test.mjs`. Check Back and Forward menu
dismissal, modified Enter destinations, group folding, pane selection,
reordering and focus. The two-window pass checks both folded and expanded
group previews, then verifies cleanup without a drop. After a failure,
inspect the first value-free error and start again with a clean fixture.
The group probe checks a folded heading drop, keyboard and hover previews,
the native editor, pane reversal, ungrouping and cancelling creation. The
transfer probe cancels a split drag, then drops it into another ordinary
window. Check order, active side, cleanup and both windows' controls.
See [the original checks](research/firefox-162-native-workflows.md) and
[the group follow-up](research/firefox-162-tab-groups.md).

### Source checkout previews, group dragging and Firefox widgets

Use the current build in a [marker-owned Firefox copy and disposable
profile](development-setup.md). Never use a personal profile. Start each
mode in a fresh process with the default Fennevia layout and one empty,
unpinned tab in a normal window. Keep the test window visible and let the
harness control focus. With the paths above, choose one flag per run.

```powershell
$mode = '--history-widget-probe'
bun --no-install --no-env-file ./tests/firefox-window-lifecycle.mjs `
    --firefox $devFirefox --profile $devProfile $mode
if ($LASTEXITCODE) { throw "Firefox check failed for $mode" }
```

- `--history-widget-probe` requires an empty Recently Closed Tabs list.
  It places Firefox's History widget on Top through Customize, closes a
  fixture tab and restores it through the anchored native panel. Check
  dismissal, the original tab, the empty closed list and widget placement.
  The probe uses the sole fixture row without reading history labels.
- `--sidebar-widget-probe` requires Firefox's revamped sidebar, horizontal
  native tabs, the default hide-on-close mode, a closed sidebar panel
  and no open Firefox View tab. Firefox may remember a visible launcher.
  It adds both widgets through Customize and checks Firefox View's hidden
  tab, actual launcher visibility, focus return and layout restoration.
  Check that a remembered launcher stays hidden at rest and appears on
  the first explicit request.
- `--tab-preview-probe` requires `browser.tabs.hoverPreview.enabled` and
  `browser.tabs.hoverPreview.showThumbnails` on and `ui.popup.disable_autohide`
  off. It checks hover and visible keyboard focus on background tabs.
  It crosses three buttons 20 times without waiting for the panel to
  close, including a late attribute notification from the previous tab
  during opening. Check the anchor and upper-left flash at `popupshown`
  and on animation frames, the final button, and dismissal on leave,
  Escape and tab close. The probe returns only pass flags. It never
  reads preview pixels or reports screen coordinates.
- `--group-drag-probe` needs tab groups, drag-to-create and split view
  enabled. Keep Firefox's default creation delay. The probe opens a second
  normal window, waits for the creation highlight before dropping, cancels
  the native editor and adds a selection to an existing group. It checks
  group order and split pairing across reordering and transfer, then
  removes a source group mid-drag to check cleanup without a drop.

These modes use synthetic input. Physical gestures, private-window behavior
and thumbnail appearance need separate checks. On failure, retain only
the failing phase and privacy-safe evidence. Start over with a clean fixture.

### Synthetic tab performance

Use the same command with `--tab-performance-100-probe`,
`--tab-performance-500-probe` or `--tab-performance-1000-probe`.
**Each size replaces the disposable window's session state.** Start a
fresh process for each size with `browser.sessionstore.restore_on_demand`
and `browser.sessionstore.restore_tabs_lazily` enabled. The probe creates
lazy blank tabs, checks the rendered list and pending count, switches
between two tabs and checks which button can receive keyboard focus.
It then sends 20 drag updates without dropping. After cancellation, the
probe switches six times between the same two tabs with layout and paint
checks, six times after settling and six times through Firefox's native
selected-tab setter. Focus the first button once, then alternate Down and
Up eight times. After each native switch the selected button must retain
focus without manual refocusing. Finally select both tabs in the same turn.
Only the last selection may receive focus. Check that the order is
unchanged and cleanup leaves one tab and no drag receiver.

Compare `tabPerformanceEvidence` on the same machine and Firefox build.
It separates initial list time, first and warm switches, synchronous drag
dispatch and time through the next animation frame. `dragStartMs` runs
from synthetic drag start until the receiver appears. `dragCycleMedianMs`
also includes the pre-dispatch hit test for each update, which may flush
layout from the previous update. `firstClickMs` and
`warmClickMedianMs` measure the synchronous part of the corresponding
switch. The switch times include this work. In the separate measurement,
`selectionClickMedianMs` covers synchronous dispatch and
`selectionUpdateMedianMs` covers the following microtask and selection
checks. `selectionLayoutMedianMs` times the bounding box read, including
any pending style or layout work it forces. `selectionPaintMedianMs`
spans the click through the first eligible Firefox paint notification.
It includes scheduling and other window work, and does not isolate the
row's paint cost or measure display latency. Synthetic button clicks
follow the keyboard focus path, including scrolling the button into view.

The settled series waits 230 ms and two animation frames before each
click. It omits the probe's synchronous bounding box read.
`settledIntervalMedianMs` measures the spacing of the two frame timestamps.
`settledDelayMedianMs` measures the delay from the second timestamp to the
resumed probe. Compare these indicators of scheduling conditions across
runs. `settledFrameMedianMs` and `settledPaintMedianMs` both start at the
click and end at the next animation frame and eligible paint notification
respectively. The callbacks can arrive in either order.

`nativeSwitchMedianMs` spans the native setter through the first frame
with matching selection. Both paths include Fennevia and Firefox.
See the [event and paint checks](firefox-internals-map.md#event-batching).
`closeMs` measures the bulk
close through the frame with one remaining row. The timings include
Firefox and Fennevia. They do not measure real page loads, memory use or
physical input latency. See the [measurement notes](research/firefox-162-tab-performance.md).

### Earlier validation

Historical public baseline, 2026-10-01:

- package: public `0.19.0-beta.1` prerelease;
- current-package Firefox 157.0 release, Build ID `20260924084938`;
- historical tested Firefox: 153.0.4 release, Build ID `20260810162159`; 154.0 release,
  Build ID `20260812182057`; and 154.0.1 release, Build ID `20260824154132`;
- installer gate: Firefox 153+ after an explicit warning that only 153, 154,
  and 157 have tested evidence (ADR-048);
- `0.19.0-beta.1` automated lifecycle, failure recovery, SessionStore,
  performance controls, focused feature probes, and exact archive evidence:
  `docs/research/firefox-157-0.19.0-beta.1-release-validation.md`; manual/hardware
  rows remain `not run` under the explicit one-time exception above;
- first real stock-stable transition: owner-confirmed ordinary runtime on
  Firefox 154.0; full update-workflow mass matrix `not run`; see
  `docs/research/firefox-154-stable-transition.md`;
- first platform: Windows 11;
- environment: copied stock Firefox program plus marker-owned direct-path
  development profile;
- completed runtime/UI/distribution milestones: #3–#18, #31, #32, #37, #39,
  and #46;
- `0.18.0-beta.1` release preparation passed `npm run verify` with 433/433 Node
  tests and the complete fixed-list suite in both PowerShell 7 and Windows
  PowerShell 5.1, including deterministic packaging and installer recovery;
  package-specific Firefox 154.0.1 lifecycle, recovery, and extracted-package
  results are recorded separately, while remaining manual mass-matrix rows are
  not inferred from those checks;
- current shell: one zero-layout frame with independent top, left, right, and
  bottom surfaces plus one centered address-overlay root;
- current functional features: vertical tabs with separate bounded pinned and
  regular scrolling partitions plus a compact address/status launcher on the
  default-left/configurable tabs side, centered address/search popup, primary
  navigation controls with bounded page status in the top surface, bounded lazy
  bookmarks on the default-right/configurable bookmark side, and anonymous
  aggregate download status in the optionally disabled bottom surface; the
  centered popup also includes fixed Urlbar permission/
  action coverage and complete native handoff;
- current placeholders: none inside the five product surfaces;
- native Firefox visible UI: exact ADR-032 toolbar/sidebar descendants collapse
  only at active rest; the complete native DOM and transient reveal path remain;
- production active state: entered only after health, with safe start,
  suspension, emergency fallback, and per-window cleanup validated.

The #6 primary/sidebar/overlay host record and #11 horizontal-tab record remain
historical evidence. ADR-026 and #31 define the current four-edge geometry and
vertical presentation.

## 2. Always use the dedicated development environment

Do not develop or validate privileged browser chrome in a daily-use profile.

Follow `docs/development-setup.md`. The recommended interactive development
entry is `pwsh -NoProfile -File .\scripts\fennevia.ps1`. That console redraws
in place and accepts mouse clicks; it does not append a new menu after every
key. Search is a literal substring filter, so `[` or a leaked SGR mouse
sequence cannot crash the host. Each TUI prompt reasserts console input mode
and VT mouse tracking after child processes such as `bun run build`. Use
`FenneviaSetup.exe` for extracted releases. To prepare the development profile
with scripts, run the following commands.

```powershell
pwsh -NoProfile -File .\scripts\firefox-dev.ps1 Initialize

pwsh -NoProfile -File .\scripts\firefox-dev.ps1 Verify `
  -FirefoxPath '<FIREFOX_PROGRAM>\firefox.exe' `
  -RequireCleanEnvironment

pwsh -NoProfile -File .\scripts\firefox-dev.ps1 Launch `
  -FirefoxPath '<FIREFOX_PROGRAM>\firefox.exe' `
  -Page about:support
```

The profile must:

- remain outside Firefox `profiles.ini`;
- contain the project ownership marker;
- contain no unrelated userChrome/userContent/loader;
- be disposable without touching another profile;
- permit Browser Console and Browser Toolbox use;
- be launched through explicit `--profile`, `--no-remote`, and
  `--new-instance`;
- use an explicitly selected copied Firefox program for package tests.

Before each real integration run, record:

- Firefox version, build ID, channel, and executable identity;
- OS version;
- profile type and clean/installed state;
- project commit;
- package version;
- test command;
- `pass`, `fail`, `blocked`, or `not run`.

Generate a redacted environment record with:

```powershell
pwsh -NoProfile -File .\scripts\firefox-dev.ps1 Environment `
  -FirefoxPath '<FIREFOX_PROGRAM>\firefox.exe'
```

`-RevealPaths` is local-only and its output must not be pasted into issues or
pull requests.

## 3. Repository and production-artifact gates

Use the [pinned Bun version](development-setup.md#2-prerequisites) and start
in the repository root. Stop if any command fails.

```powershell
bun install --frozen-lockfile --ignore-scripts --no-env-file --linker=hoisted --backend=copyfile
bun run verify
powershell.exe -NoProfile -ExecutionPolicy Bypass `
  -File .\tests\run-static-powershell-tests.ps1
```

`bun run verify` runs the following checks.

- Biome formatting checks across the root and installer frontends
- Biome lint and the Firefox boundary tests, including Svelte templates
- Svelte/TypeScript checking;
- pure and component tests with aggregate LCOV coverage of at least 80%
  of lines and 80% of functions in loaded `src/app` and `src/firefox` modules;
- the fixed-list PowerShell bootstrap/profile/installer/GUI/release/artifact/
  identity/health/host/lifecycle suites;
- root dependency inventory and vulnerability audit at moderate severity or above;
- deterministic frontend and bridge builds;
- package-manifest synchronization;
- exact production artifact scanning.

Run `bun run test` for the root tests alone or `bun run test:coverage` to
include the coverage check. The [root configuration](../bunfig.toml) limits
discovery to `tests/`. The runner distributes files across four workers and
isolates each file. The [coverage check](../scripts/check-coverage.mjs)
uses the combined line and function counts in `coverage/lcov.info`.
[Focused runs](#focused-regression-checks) exercise selected files without
applying the aggregate thresholds.

When changing [CI selection](development-workflow.md#windows-ci), run
`bun test --no-install --no-env-file ./tests/ci-scope.test.mjs ./tests/codeql-workflows.test.mjs`.
Check Windows scope for mixed changes. The PR should run Windows CI alone.
An ordinary push to `main` should schedule neither Windows CI nor CodeQL.

Use `pwsh -NoProfile -File ./tests/release-workflow.Tests.ps1` to exercise
the [CodeQL gate](development-workflow.md#codeql) with clean, blocking,
missing and malformed reports. For a live check, manually dispatch **CodeQL**
on the test branch and confirm that all three uploads reference the selected
commit. This checks scanning without triggering release packaging.

Each fixed-list PowerShell suite logs its engine, file name, status and
`elapsedMs` under `event=powershell.suite`. Use that duration to compare
the two hosts. CI collects their output after the parallel work finishes,
so adjacent log timestamps do not measure individual suite runtimes.

CI also requires a clean working tree after rebuilding. Start clean and
confirm `git status --short` succeeds with no output after verification.
For a small change, run the
relevant test directly. Use the [personal prerelease checklist](#personal-prereleases)
to select any additional Firefox checks.

Run the artifact gate directly when diagnosing package output:

```powershell
pwsh -NoProfile -File .\scripts\check-production-artifacts.ps1 `
  -ArtifactRoot .\profile\chrome\fennevia `
  -InventoryPath .\package-manifest.json
```

The current profile inventory is the closed `expectedFiles` list in
`package-manifest.json`. The gate rejects unplanned files/chunks, endpoints,
runtime networking APIs, HMR/dev-server markers, bare or dynamic imports, source
maps, development source, executable binaries, symlinks/junctions, and unsafe
paths.

A build must not leave a dirty generated-artifact or manifest diff unless that
change is intentional and reviewed. Never hand-edit generated bridge or shell
files.

Shell UI locale mapping, the optional `Services.locale` bridge, catalog key
parity, and `t()` interpolation are covered by `tests/locale-state.test.mjs`,
`tests/firefox-locale.test.mjs`, and `tests/i18n.test.mjs` in the ordinary CI
gate. Switching the Firefox UI language (including language-pack changes
without restart) is a real-Firefox release check and is `not run`.

The fixed-list PowerShell suites include `fennevia-gui.Tests.ps1`,
`release-packaging.Tests.ps1` and `release-installer.Tests.ps1` on PowerShell
7 and Windows PowerShell 5.1. The GUI event, layout, confirmation and
protected elevation-file fixtures cover the manual
[WinForms fallback](../scripts/fennevia-gui.ps1).
Use the native tests above for the Tauri GUI and worker. The
[Rust release inventory test](../installer/crates/installer-core/tests/release.rs)
checks that even a correctly hashed copy of the retired C# launcher source
is rejected as an extra file.

The [installer suite](../tests/installer.Tests.ps1) compares program and
profile contents separately across previews, repairs and rollback. It also
rejects a junction above a missing destination. The
[release installer suite](../tests/release-installer.Tests.ps1) keeps the
full offline file inventory and changes one byte of a document and the
fixture worker in separate trials. Both must fail on a new preview even at
the original size. The [packaging suite](../tests/release-packaging.Tests.ps1)
rejects hidden and missing native workers.

Packaging checks cover deterministic archive comparison, sorted entries,
strict extracted inventory under a Unicode path with spaces, checksums,
source records, tamper rejection, registered-profile opt-in, the release
version gate and older-browser recovery. Full qualification also exercises
double-click launch, UAC, a system Firefox install and the complete
install/no-op/disable/repair-or-update/enable/uninstall sequence from the
extracted ZIP.

The release-specific real recovery wrapper injects a missing ownership-proven
frontend bundle only below the marker-owned test profile, hard-disables the
package, restores the exact file through release Update while preserving
disabled state, verifies a native-only cold start, enables, and reruns the full
lifecycle matrix. Its `finally` restores exact bytes/enabled state and removes
its bounded temporary backup:

```powershell
pwsh -NoProfile -File .\tests\firefox-release-recovery.ps1 `
  -FirefoxPath '<COPIED_FIREFOX_PROGRAM>\firefox.exe' `
  -ProfilePath '<FENNEVIA_DEV_PROFILE>' `
  -PackageRoot '<EXTRACTED_RELEASE_ROOT>'
```

## 4. Minimum runtime matrix

| Case                             | Expected result                                                                                                                               |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Three clean cold starts          | One bootstrap and one process runtime per process                                                                                             |
| Ordinary restart                 | Fresh per-window frame, bridge, roots, and state; no stale callbacks                                                                          |
| Second normal window             | Independent complete frame and feature state; no duplicate process runtime                                                                    |
| Private window                   | Full explicitly tested feature support or complete native fallback; never partial initialization                                              |
| Close/reopen window              | Hosts, roots, bridge contexts, listeners, observers, holds, timers, mappings, and pending work are removed                                    |
| Persisted session rehearsal      | A new process restores fixed native/frontend order, selected/pinned/lazy state; fail-open remains usable; cleanup restores the blank baseline |
| Runtime stop twice               | First stop disposes; second is idempotent                                                                                                     |
| Missing manifest                 | Clear bootstrap failure; native UI usable                                                                                                     |
| Malformed manifest               | Clear registration/entry failure; native UI usable                                                                                            |
| Missing/broken entry             | Privacy-safe first causal stack; no partial runtime                                                                                           |
| Broken frontend bundle           | No `healthy`/`active`; partial frame cleaned; native UI usable                                                                                |
| Missing/invalid CSS              | No activation; native UI usable                                                                                                               |
| Missing bridge capability        | Typed fixed-symbol failure and complete cleanup                                                                                               |
| Emergency fallback               | Matching window's project lifecycle is disposed without Svelte                                                                                |
| Safe start                       | Manifest lookup/import/mount skipped early                                                                                                    |
| Browser Toolbox                  | Project ownership and native retention are inspectable                                                                                        |
| Install/update/disable/uninstall | Only owned files change; stock startup restored                                                                                               |
| Unsafe package target            | Preflight rejects before mutation                                                                                                             |
| Cleanup/reinstall                | No owned residue, stale process, or unexplained cache action                                                                                  |

For full qualification, record the environment, command and observation for
each case. For personal prereleases, select the relevant cases above.

## 5. Current shell-frame and edge-controller matrix

Use these cases for full qualification or select the relevant ones for a change to #31.

### Ownership and mount

- exactly one `#fennevia-shell-frame-host` per managed browser window;
- exact top, left, right, and bottom host order;
- one final address-overlay host after the four edge hosts;
- one XHTML mount target and one Svelte root per edge plus one for the address
  overlay;
- all-or-nothing attach and rollback;
- project-owned style attached and parsed;
- project ownership stops at frame descendants;
- no Firefox-native node is moved, reparented, removed, or managed by Svelte;
- frame and hidden surfaces reserve no permanent browser-content geometry.

### Reveal state

For each edge:

- hidden default;
- pointer reveal from the matching narrow trigger;
- keyboard reveal command;
- focus hold;
- popup hold where supported;
- bounded programmatic hold where used;
- delayed hide after the last hold clears;
- default and minimum/maximum ADR-054 in-window and window-leave hide delays,
  including changing each applicable value while the one hide timer is pending;
- default and minimum/maximum temporary programmatic reveal durations;
- zero/default/maximum shortcut-tip durations, including no initial footer at
  zero and a timed non-fading expiry under reduced motion, on every edge
  including bookmarks; the bookmarks status row stays empty unless there is a
  real notice;
- rapid exit/re-entry;
- pointer moving into browser content uses the in-window delay; pointer leaving
  the Firefox window uses the window-leave delay; a duplicate window-level
  event does not create or restart a second timer;
- dragging the native window from neutral top/left/right/bottom panel chrome
  retains the dragged source edge's pointer hold, suppresses every other edge's
  pointer reveal until the matching mouse/pointer release, ignores source
  pointer-out noise during the native move loop, and then hides only after a
  real post-drag pointer exit without revealing top after a side drag;
- pressing and releasing the same neutral draggable chrome without moving the
  window, including sub-threshold pointer jitter, ends the drag candidate and
  schedules the one shared inside-window hide path instead of retaining a stale
  pointer hold;
- `Escape` priority and dismissal;
- focus transfer into the surface;
- focus restoration to the prior valid target only while the owning Firefox
  window is active and focus remains inside the closing surface; preserve focus
  that already moved elsewhere, and discard the saved origin on background
  dismissal without calling focus or blur;
- with Firefox behind another application, pass over exposed edges in single
  and multiple panel modes, both with and without prior panel focus, then leave
  and wait for auto-hide: no activation or taskbar flashing; return to Firefox
  and verify keyboard reveal and Escape restoration still work (the 2026-09-09
  component regression tests pass; real Firefox/Windows confirmation is
  `not run`);
- ADR-089's inactive-window null-destination exit must reach the shared
  window-leave delay even when its point remains inside a visible panel.
  The matching foreground event retains ADR-067's mutation-noise protection.
  The eight-case 157 production probe passes; physical cross-application
  pointer movement and taskbar behavior still need owner confirmation;
- disposal during a pending hide or hold.

### Corners and collisions

- top-left, top-right, bottom-left, and bottom-right ownership;
- deterministic pointer arbitration;
- rapid movement between adjacent edges;
- no accidental double reveal from a corner;
- default, minimum, and maximum trigger thickness with matching CSS hit geometry
  and point/corner arbitration;
- legitimate simultaneous non-pointer holds;
- ADR-077 `single-dynamic`, `single-reserved`, `multiple-dynamic`, and
  `multiple-reserved` behavior, including immediate multiple-to-single
  convergence, Firefox-popup priority, and the bounded newly-opened-tab Tabs
  exception;
- dynamic clearances following only visible neighbors and reserved clearances
  following effectively enabled Top/Left/Right lanes, including disabled and
  customize-empty optional panels;
- no overlap that makes a required control unreachable;
- narrow/short window fallback;
- ADR-080 at 560 CSS px and below with `allowCompactWindow` both false and true:
  Bottom owns a full-width lane, a lone side remains at most 320 CSS px and
  leaves at least 104 CSS px of opposite-side client area, two visible sides
  split, and pointer exit still reaches the ordinary delayed auto-hide path;
- ADR-080 at 360 CSS px and below: a lone side may use the full available width,
  two sides still split, compact Top/Bottom heights match their clearances, and
  `Escape` plus keyboard reveal/dismissal remain usable when the pointer corridor
  is intentionally absent;
- all four ADR-080 panel states with Bottom visible/hidden/disabled and dynamic/
  reserved lanes, including no side/Bottom overlap, bounded Row scrolling,
  in-panel side shortcut hints, and viewport-clamped customize fallback.

### Environment and accessibility

- normal, second-normal, and private windows;
- maximized, restored, resized, snapped, narrow, short, ultrawide, and high-DPI
  layouts where practical;
- browser fullscreen;
- DOM fullscreen suspension;
- customize-mode suspension;
- native modal/window-modal suspension, including first-run Terms of Use
  Spotlight: native chrome must hide again after the HTML dialog closes even
  if `window-modal-open` remains;
- light and dark Firefox themes;
- default shell colors following Firefox Light/Dark/System design tokens;
- very light, dark, saturated, patterned, and moving content behind surfaces;
- backdrop-filter unavailable or transparency reduced;
- `prefers-reduced-motion`;
- forced colors/high contrast;
- visible focus and meaningful accessible names/roles/states.

The frame may be pointer-active only at the documented edge triggers and
visible owned surfaces. The center content hit target must remain Firefox-owned
except while the existing address overlay or ADR-084 customize backdrop is
visibly open and intentionally owns that bounded full-frame pointer barrier.

## 6. Feature-specific matrices

### 6.1 Tabs and configured side surface — implemented

Validate:

- one tab, many tabs, and bounded vertical overflow, with New Tab remaining
  reachable outside both scroll partitions;
- no pinned tabs collapses the pinned area completely; one and many pinned tabs
  render in a labelled section fixed above the divider while regular-tab
  scrolling does not move it;
- many pinned tabs scroll only inside their height-capped partition, regular
  tabs retain usable space below, and stable scrollbar gutters avoid row-width
  jumps between partitions;
- ADR-086/087 drag autoscroll: no overflow remains stationary; one-to-three extra
  rows retain fine control; several screens of overflow allow gradual outer-
  edge acceleration. Moving inward stops immediately, reversing resets dwell,
  and approaching either end slows the fast range. Verify 60/120 Hz, short
  viewports, horizontal Tabs, and pinned/regular isolation. Repeated pointer
  updates in the slow band must keep scrolling even below one pixel per
  frame. Check a partition made entirely of collapsed group headings and
  the last pinned insertion point with multiple selected tabs. While the pointer
  is stationary, both the moving row and insertion indicator follow scrolling;
  the eventual native order matches the visible drop target. Drop, cancel,
  target/window exit, blur, and disposal remove every transient scroll-owner
  marker and animation callback; completion/cancellation removes the drag
  receiver. Native partition scrollbars remain visible during the drag, their
  thumbs follow actual scroll position, and vertical gutters stay stable.
  The transparent receiver accepts drag hits outside the list/partition
  ancestry; ordinary scrollbar input returns after the drag. The focused
  marker-profile command is
  `bun --no-install --no-env-file ./tests/firefox-window-lifecycle.mjs --firefox <DEV_FIREFOX> --profile <DEV_PROFILE> --tab-drag-scroll-probe`;
  this is DOM-event automation, not proof of a physical OS drag session. Exact
  results and remaining rows are in `docs/research/firefox-155-tab-drag-scroll.md`;
- exact native order within the pinned-then-regular partition contract;
- selected, title, safe favicon/fallback, pinned, and loading state; a loaded
  favicon hides the adjacent fallback while loading/error restores only the
  fallback, so both layers are never visible together;
- native and custom select/new/close/pin/unpin used alternately;
- opening a tab by keyboard scrolls its button into view once. Opening
  a background tab externally must not take focus. A later action can
  cancel queued focus even after the close retry timer has fired;
- after the tab surface's initial snapshot, a newly opened tab reveals its
  configured edge for 500 ms. For a batch, highlight just the selected new
  tab or, if none of the additions is selected, the last visible new tab.
  An entirely hidden batch leaves the edge at rest;
- selected/background/last-tab close behavior;
- rapid event/action bursts;
- long, empty, emoji, markup-like, Unicode, and bidirectional titles;
- rejected/failed favicon;
- Up/Down, Home/End, Enter/Space, Delete, sibling pin/close/mute controls;
- middle-click close without autoscroll and without first selecting that tab;
- pin/unpin and mute/unmute/resume-media buttons accept only primary
  clicks or keyboard activation; a middle click on those buttons or their
  nested icons performs no action and cannot bubble into row-level tab close;
- the close button and its nested icon also accept middle-click through the
  row's `auxclick` path; the preceding non-primary `click` cannot close it early
  or cause duplicate execution;
- middle-click or Ctrl/Command-click on New Tab opens a related tab after the
  current tab without autoscroll and without a duplicate `click`+`auxclick`
  open; Shift plus that related gesture opens it in the background; ordinary
  left-click New Tab still appends at the end;
- mouse-initiated close by middle button or the close control keeps the tab
  surface held when the pointer remains inside the panel after the tab row is
  removed, clears an action-induced stale focus hold, and still uses the shared
  delayed-hide path on a real pointer exit; keyboard and touch activation do
  not synthesize a pointer hold and retain deterministic focus recovery;
- mouse-initiated tab selection remains held until a real pointer exit because
  the pointer hold is acquired before the native action, reasserted after the
  DOM update, and not released from the select path, from a still-active
  chrome window `blur`, or from a null-`relatedTarget` `pointerout` whose
  coordinates remain inside both the window viewport and the visible panel,
  without leaving the clicked tab focused as a second persistent hold;
- single-tab upward and downward drag reorder, Firefox-owned multi-selected
  block reorder, and `Ctrl+Shift+ArrowUp/Down` within the pinned partition;
- pointer-aligned full-row browser drag image, an actual source row that follows
  the pointer without transform lag while inside its strip, stable pre-transform
  midpoint hit testing with scroll compensation, pinned-partition movement
  bounds, one-slot neighboring-row shifts, and a valid before/after marker that
  remains at the exposed landing gap;
- pinned boundary clamp, drag-leave shift/marker cleanup with valid re-entry,
  and drop/end/disposal cleanup of geometry, transforms, marker, and the
  existing left pointer hold;
- the first and last 32 CSS pixels of the scrollable list resolve to their
  boundary positions (capped at half-height for short lists), and dragging over
  the surrounding owned strip gap or New Tab region reaches the nearest list
  end without adding permanent space; the middle row thresholds remain
  unchanged;
- non-finite list/row geometry cancels the target, and a same-window drop whose
  non-throwing native move does not produce the complete expected identity
  order remains unconsumed and reports a typed rejected move;
- ordinary default tab-drag cursor, hover/focus disclosure of secondary
  actions, declared reorder shortcuts, and one polite successful-move
  announcement;
- reduced-motion suppression of meaningful background-row transition duration
  without delaying direct pointer tracking, plus a visible forced-colors drag
  source;
- native `#tabContextMenu` on a background tab, including complete static and
  dynamic localized labels, translation before open, left-edge popup hold, and
  NativeUi handoff that does not reveal original Firefox chrome;
- audio playing/muted/blocked indicator and mute toggle without first selecting;
- camera, microphone, and screen-sharing indicators from the closed native tab
  value, with unknown values omitted and no fake capture action;
- crashed-tab and picture-in-picture status badges with localized accessible
  names;
- exact packaged Firefox resources for fallback/loading/audio/status/pin/close,
  fixed trailing pin/close placement with and without audio, and no
  text-symbol placeholder icons;
- native `loading.svg` while `busy`, with no second project rotation and its
  packaged reduced-motion behavior left intact;
- container color stripe as an explicit independent logical-inline-start
  element, bounded label, optional identity-service lookup with the closed
  native `identity-color-*` class fallback, and visible forced-colors fallback;
  private windows omit container;
- attention indicator;
- deterministic close-focus recovery;
- selected item remains reachable;
- direct frontend unmount/remount;
- stale/foreign ID rejection;
- marker-only tab drag data after `clearData()`, with no `text/plain`, URL,
  opaque tab ID, or random drag ID in `DataTransfer`;
- same-window drag move, target-strip cross-window adoption at a pinned-aware
  insertion point, and target-browser-content append at the tab-list end;
- target-window entry over either browser content or the project frame reveals
  and holds that window's configured tab surface before list hit testing; moving
  between target content and list keeps it visible;
- an external target preview reserves one real row-height layout slot only for
  a valid target index, so a short target list extends without a
  transformed-overflow scrollbar while a genuinely height-constrained list
  remains scrollable;
- the accepted target index also shows one pointer-transparent, aria-hidden
  tab-shaped row at the exact insertion point, using only a fixed localized
  label and packaged tab icon; target-content dragover shows the append
  position, the owned tab-drop wrapper snaps to its nearest end, and
  project-frame space outside that wrapper shows no false preview;
- leaving the target browser window again without dropping clears the visible
  preview, hidden layout slot, marker, external drag state, and left hold;
  nested/internal `dragleave` events with non-null `relatedTarget` do not clear
  a still-active target;
- an unconsumed source drag delegates to Firefox window detach only after an
  unconsumed `dragend` screen point is at least 16 CSS pixels from source
  `dragstart`; a quick click, micro-drag, invalid point, Escape, disabled
  detach, stale state, and a sole-tab source do not create a window;
- no pending post-detach tab set blocks a later gesture: full-list reorder,
  same-kind adoption, and intentional outside-tabbar detach remain available,
  while repeated terminal handling for one source ID stays idempotent;
- with Customize closed, every composable-layout ancestor ignores a child
  tab's bubbling `dragstart`; the event remains unprevented after the component
  handler and proceeds to native `dragenter`/`dragover`/`drop`/`dragend`;
- with Customize open, an exact layout-node drag remains owned by the layout
  editor, while nested widget drags remain independently owned;
- dropping a tab back at the same insertion point reaches the local
  list/drop-zone terminal path and leaves the row clickable/draggable. A later
  tab in that same window recovers any stale same-context coordinator transfer
  without shell fallback;
- local same-window drop is not preempted by a capture-phase terminal fallback;
  multi-index reorder, outside-window detach, and cross-window adoption all
  retain their respective owners;
- a new drag in another window does not use same-context recovery to cancel a
  genuinely active source transfer;
- normal/private cross-window inspection and adoption rejection;
- close the source tab during a cross-window preview without `dragend`.
  The receiver must disappear and the target must accept selection and a new
  drag. Repeat with a successful drop to check that adoption completes once;
- capture-phase source `dragend`, source-snapshot disappearance after adoption,
  null-related-target true target-window leave, target drop, setup failure,
  component disposal, and window disposal release local drag state and the left
  pointer hold through the shared edge hide owner; after source DOM
  reconciliation, stale focus/keyboard holds are released only if focus is no
  longer inside that surface, and an in-window reorder does not trigger the
  snapshot fallback;
- bridge-capability failure;
- no title, URL, or favicon value in normal diagnostics;
- native tab strip remains attached and unchanged; active rest may collapse its
  exact item owner, while native focus/popup/Urlbar/original-toolbar reveal
  restores it.

Evidence:

- `docs/research/firefox-153-tabs-bridge.md`;
- `docs/research/firefox-153-tab-strip.md`;
- `docs/research/firefox-153-tab-strip-parity.md`;
- `docs/research/firefox-153-four-edge-shell.md`;
- `docs/research/firefox-153-154-native-shell-icons.md`;
- `docs/research/firefox-154-tab-drag-spatial-preview.md`;
- `docs/research/firefox-154-cross-window-tab-drag.md`;
- `docs/research/firefox-154-tab-detach-intent.md`;
- `docs/research/firefox-154-tabbar-interaction-follow-up.md`;
- `docs/research/firefox-154-shell-interaction-second-follow-up.md`;
- `docs/research/firefox-154-tab-select-pointer-hold.md`;
- `docs/research/firefox-153-154-related-new-tab.md`;
- `docs/research/firefox-153-154-tab-multiselect.md`;
- `docs/research/codebase-robustness-audit-2026-08-24.md`.

ADR-062 focused validation passed the complete `npm run verify` gate with
318/318 Node tests, 87.49% line coverage, 95.11% function coverage, all fixed
PowerShell 7 suites, deterministic generated output, dependency review, and
14/14 accepted production artifacts. The same fixed suite also passed under
Windows PowerShell 5.1.

ADR-063 focused coordinator, bridge, adapter, external-index, payload-source,
capability, and disposal tests pass. The complete `npm run verify` gate passed
with 326/326 Node tests, 87.36% line coverage, 79.08% branch coverage, 95.24%
function coverage, all fixed PowerShell 7 suites, dependency audit,
deterministic frontend/bridge builds, and 14/14 accepted production artifacts.
The same fixed suite passed under Windows PowerShell 5.1. Real Firefox results
are not inferred from that automation.

The latest combined ADR-062/ADR-063 refinement adds live source-row movement,
target-window reveal/hold, a row-height external target layout slot, a visible
generic target row, true-window-exit cleanup, and the ordinary Firefox cursor.
Its complete `npm run verify` gate passed with 327/327 Node tests, 87.38% line
coverage, 79.12% branch coverage, 95.24% function coverage, all fixed
PowerShell 7 suites, dependency audit, deterministic frontend/bridge builds,
and 14/14 accepted production artifacts. The fixed suite also passed under
Windows PowerShell 5.1.

The source-window auto-hide follow-up adds active-dragged-ID disappearance as
an idempotent cleanup signal, plus a post-DOM focus/keyboard release guarded by
actual remaining surface focus. `tests/tab-strip.test.mjs` passed 9/9 after the
change. The complete `npm run verify` gate passed with 331/331 Node tests,
87.27% line coverage, 79.19% branch coverage, 95.23% function coverage, all
fixed PowerShell 7 suites, dependency audit, deterministic frontend/bridge
builds, and 14/14 accepted production artifacts. The fixed suite also passed
under Windows PowerShell 5.1. Real Firefox results are not inferred from this
automation.

ADR-065 adds source-edge retention during native window drag, post-mutation
pointer/focus reconciliation for tab select and close, and an independent
container identity layer. Its focused edge/tab/frontend suite passed 29/29.
The complete `npm run verify` gate passed with 351/351 Node tests, 87.51% line
coverage, 79.68% branch coverage, 95.31% function coverage, all fixed
PowerShell 7 suites, dependency audit, deterministic frontend/bridge builds,
and 14/14 accepted production artifacts. The fixed suite also passed under
Windows PowerShell 5.1. Real Firefox results are not inferred from this
automation.

ADR-066 adds click-versus-drag candidate reconciliation, synchronous pointer
retention before tab mutation, explicit container markup with a closed native
class fallback, and mutually exclusive favicon/fallback layers. Its focused
edge/tab/bookmark/frontend suite passed 56/56. The complete `npm run verify`
gate passed with 356/356 Node tests, 87.51% line coverage, 79.75% branch
coverage, 95.32% function coverage, all fixed PowerShell 7 suites, dependency
audit, deterministic frontend/bridge builds, and 14/14 accepted production
artifacts. The fixed suite also passed under Windows PowerShell 5.1. Real
Firefox results are not inferred from this automation.

ADR-067 keeps pointer-origin tab select on the shared pointer hold until a
geometric exit, classifies only in-viewport in-panel null-`relatedTarget`
pointerouts as chrome noise rather than a window leave, ignores window `blur`
while `Services.focus.activeWindow` is still this chrome window, reasserts the
pointer hold during in-list tab drag and after source `dragend` without using
those event coordinates, blurs leftover surface focus after a
pointer-origin restore or tab drag, and shortens the coupled new-tab highlight
and programmatic reveal to 500 ms. Focused tab/edge-interaction/frontend
automation passed 22/22 and `npm run typecheck` reported zero diagnostics.
Real Firefox select-while-hovering, new-tab highlight timing, second-window,
and private-window rows: **not run**.

Issue #60 real Firefox rows (middle-click, audio/mute, container stripe,
background-tab native menu, drag/keyboard reorder, menu popup hold, private
window without containers, fail-open, disposal during menu/drag): **not run**.

Issue #109 / ADR-071 real Firefox rows (Accel toggle, Shift range, keep-multi
click, group drag/adopt/detach, one-row collapsed group-drag preview that
expands on drop, row close/mute/pin on a multi-selected set,
Ctrl+Shift+Arrow block move, Shift+Arrow range, Accel+Space toggle, native
menu plural actions): **not run**.

ADR-072 focused tests reproduce and correct single-tab downward placement,
reject non-finite midpoint geometry and a silent native no-op, and cover the
pure top/bottom magnetic-zone mapping plus owned wrapper event contract. The
complete `npm run verify` gate passed with 373/373 Node tests, 87.49% line
coverage, 79.85% branch coverage, 95.39% function coverage, all fixed
PowerShell 7 suites, dependency audit, deterministic frontend/bridge builds,
and all 14 production artifacts. The fixed suite also passed under Windows
PowerShell 5.1. Full evidence is recorded in
`docs/research/codebase-robustness-audit-2026-08-24.md`. Real Firefox
single/multi upward and downward drops, top/bottom magnetic targeting,
overflow/autoscroll interaction, second/private windows, and failure injection:
**not run**.

ADR-058 real Firefox rows (camera/microphone/screen capture transitions,
crashed tab, simultaneous audio/PiP/capture status, narrow-panel control
alignment, reduced motion, forced colors, high DPI, normal/second/private
isolation, and cleanup): **not run**.

ADR-060 real Firefox rows (native Settings gear and all other fixed shell
resources, normal/second/private windows, light/dark/system themes, native
loading animation, reduced motion, forced colors, high DPI, missing-resource
fail-open, sizing, color, and optical alignment): **not run**.

ADR-062 real Firefox rows (full-row drag ghost alignment, live source-row
pointer tracking, stable upward and downward landing gaps, fast direction
reversal, overflow autoscroll, pinned boundary behavior, reduced motion, forced
colors, screen reader announcement, normal/second/private isolation, and
disposal during drag): **not run**.

ADR-063 real Firefox rows (target-strip insertion, target-content append,
source-content detach, non-Firefox application detach, Escape cancellation,
sole-tab behavior, pinned partitions, overlapping windows, left-edge auto-hide,
target-window reveal/hold while crossing content and list, visible target-row
placement and cleanup after leaving the target again without dropping,
source left-panel auto-hide after adoption even when source `dragend` is not
observed, normal/second/private rejection/isolation, source/target window
closure, missing-capability fail-open, and Browser Console/Toolbox ownership):
**not run**.

ADR-073 real Firefox rows (zero/one/many pinned tabs, independent pinned and
regular overflow, pin/unpin focus transfer between partitions, selected pinned
tab visibility, same- and cross-window drag in both partitions, short and
narrow windows, reduced motion, forced colors, high DPI, normal/second/private
isolation, fail-open, and disposal during drag): **not run**.

The initial 2026-09-06 action-button refinement passed the complete
`npm run verify` gate (441/441 Node tests, fixed PowerShell 7 suites,
deterministic build, and 14/14 artifact scan). The owner then explicitly kept
middle-click on the close button as well as the tab body and New Tab. That
follow-up passed 18/18 focused tab tests, lint, typecheck, deterministic build,
the artifact scan, and the updated lifecycle harness on isolated Firefox
155.0.1 BuildID `20260903215306`. Non-primary events on pin/unpin and audio
buttons and their nested icons leave tab count, selection, pinning, and mute
unchanged; right-click also leaves the close button inert. Middle-click on the
close icon cannot close on `click`, closes once on `auxclick`, and preserves
background-tab selection. Primary pin/unpin/mute/unmute/close still pass.
The tab-body and New Tab middle handlers are unchanged. This is scripted event
evidence; physical mouse, assistive technology, and the complete multi-select
gesture matrix remain not run. Windows PowerShell 5.1 was not rerun for these
frontend-only refinements.

### 6.2 Top navigation — implemented

Validate:

- Back/Forward state against native controls;
- Reload/Stop transitions;
- Home through `BrowserCommands.home()` without reading the homepage URL;
- middle-click Back/Forward/Home/Reload opening through Firefox
  `whereToOpenLink` / `reloadOrDuplicate`;
- one physical middle click invokes exactly one navigation action even if
  browser chrome dispatches both `click` and `auxclick`;
- New Tab;
- configured-tab-edge programmatic reveal and a 500 ms new-tab highlight after
  `TabOpen`;
- selected-browser handoff;
- redirects, same-document navigation, error pages, and tab close;
- rapid command/tab-switch sequences;
- no action against the previous selected browser;
- bounded text-only title and display-URI state;
- current Firefox command/controller semantics;
- top-edge pointer/keyboard/focus/popup behavior;
- Back/Forward/Reload/Home activation blurs the control so leftover
  `focus-held` cannot block auto-hide after the pointer leaves;
- no editable address field in the top surface;
- native navbar/Urlbar/toolbox retained;
- direct frontend unmount/remount and window/runtime disposal;
- normal, second-normal, and private-window isolation;
- navigation capability, frontend, and safe-start failure recovery.

Evidence: `docs/research/firefox-153-navigation-controls.md` and
`docs/research/firefox-153-home-and-new-tab-reveal.md`. Home click, Alt+Home
comparison, Ctrl+T left reveal, and highlight timing are `not run` for this
addition.

### 6.3 Compact address launcher and popup — implemented (#13)

Validate:

- short non-editable launcher with bounded committed location;
- scheme-trimmed `gURLBar.value` remains the launcher-at-rest value while a
  freshly opened, immediately focused popup draft uses bounded
  `gURLBar.untrimmedValue`, including `https://` when Firefox retained it;
- suggestion startup writes that full draft through Firefox's native value
  setter, then uses the normalized value read back from `gURLBar.value` for the
  explicit `startQuery()` string and native selection bounds;
- the composable launcher alone has one `--fennevia-space-1` inline margin and
  a matching two-sided maximum-width subtraction; Left, Right, and Bottom also
  use that token as block margin, while Top relies on its bounded root block
  inset and the centered address panel remains unchanged;
- invalid native proxy state uses the selected URI rather than transient native
  input, hidden initial/home/new-tab/private locations stay empty, and repeated
  open/refocus never overwrites an in-progress draft;
- one compact Firefox Trust shield at the leading edge inside the launcher
  address frame, with fuller combined text in the popup;
- clicking that shield or the popup Trust/permission rows closes the custom UI
  as applicable and opens Firefox's current native Trust or permission panel;
- secure, insecure, internal, error, protection blocking/detected/exception,
  non-handleable, transient, and unknown status mapping without URL inference;
- ordinary URLs, host-like input, and ordinary searches;
- empty, whitespace, executable-scheme, and over-4,096-character input;
- current Firefox fixup/search/principal/load semantics through
  `gURLBar.handleCommand()`;
- independent unsubmitted draft;
- background same-tab navigation draft retention and selected-tab-change
  discard;
- redirects, Back/Forward, reload, stop, tab switch, and new tab;
- launcher activation, repeated `Ctrl+L`, Enter, Escape, backdrop cancel, and
  focus-boundary close;
- healthy-only custom `Ctrl+L` ownership;
- native `Ctrl+L` fallback while inactive, failed, safe-started, unsupported, or
  disposed;
- focus restoration to a valid prior project/native control or selected
  content;
- cancel, backdrop, or focus-boundary close after launcher activation returns
  focus to selected content instead of re-revealing the launcher, so the left
  focus hold clears and auto-hide does not require another content click;
- all four edge surfaces suppressed while popup state has priority;
- no input/complete URL in normal diagnostics or project persistence;
- no native Urlbar, identity/protections panel, permission, or page-action DOM
  moved or managed;
- bridge/component/overlay failure, exact cleanup, and native-visible recovery;
- missing/non-string `gURLBar.untrimmedValue` fails required navigation health
  before listeners attach with the exact build-scoped symbol;
- normal, second-normal, private, frontend recovery, and Browser Toolbox runs.

The real harness creates a temporary loopback-only Firefox search engine for
the ordinary-search case, restores the prior default, and removes the engine in
`finally`. Its delayed page is also loopback-only. No submitted test query is
sent to an external service.

Focused state/bridge tests passed 92/92 and cover the trimmed/editable split,
invalid proxy, hidden location, bounds, refocus preservation, and missing
capability. The launcher-spacing and narrow Top scrollbar frontend regression
passed 10/10. The complete ordinary gate is recorded under section 6.9. The
launcher/popup visual, spacing, selection behavior, and scrollbar pointer
behavior in real Firefox are **not run**.

Evidence: `docs/research/firefox-153-address-popup.md` and
`docs/research/firefox-153-154-urlbar-editing-value.md`.

### 6.4 Urlbar trust, permission, and action coverage — #37 validated; ADR-059 real follow-up pending

Validate:

- the short configured-tabs-side launcher shows only committed location plus
  one Firefox-style Trust shield at the leading edge inside the shared address
  frame;
- the shield and centered popup's compact Trust utility combine real Firefox
  connection/HTTPS and ETP status while keeping both bounded labels in the
  accessible name;
- clicking the launcher shield or popup Trust/permission row closes the custom
  popup as applicable and opens Firefox's current native Trust or permission
  panel;
- active, disabled, insecure, and warning map to the exact four fixed packaged
  `chrome://browser/skin/trust-icon-*.svg` masks, with no copied asset,
  generated-CSS URL, `<img>`, or network fallback;
- ordinary HTTP, valid HTTPS, secure internal, and real network-error
  classifications are derived from `gIdentityHandler`, never from URL text;
- ETP unavailable, clear/detected/blocking, exception, and restored states
  match current `gProtectionsHandler`/allow-list state; an HTTPS ETP exception
  changes the combined shield to disabled, while insecure/warning connection
  meaning retains priority;
- fixed active-sharing and blocked-permission indicators update from Firefox
  owner attributes; unknown permissions remain native-only;
- clearing the parent permission visibility attribute before Firefox clears a
  stale blocked child publishes no contradictory blocked state and does not
  fail the adapter, subscriber, or shell lifecycle;
- static, conditional, overflow, extension, unknown native, search-mode,
  persisted-search, and remote-control presence remains fixed and bounded;
- non-actionable Urlbar capability badges are absent from the custom popup;
  bookmark, zoom, translation, extension, and other native actions remain
  available through the complete native-Urlbar handoff;
- switch-to-tab, extension result labels, providers, suggestions, autofill,
  search one-offs, prompt anchors, and all native panels remain available
  through Firefox rather than a custom replica;
- dynamic native zoom visibility appears and clears without polling;
- **Open Firefox address bar** closes the custom popup and focuses the
  current native `gURLBar`;
- no URL, origin, certificate, permission record/scope, extension identity,
  action ID, localized native label, or provider result enters Svelte through
  the Urlbar-coverage adapter, normal diagnostics, datasets, CSS variables, or
  persistence;
- one per-window observer is disconnected exactly once across normal, second,
  private, unmount/remount, fallback, window close, and runtime disposal;
- missing owner root, observer, or native-handoff capability fails open and
  leaves native UI usable.

The real targeted matrix uses an ephemeral loopback server. It temporarily maps
`fennevia.test` through Firefox's local-domain test preference so ordinary HTTP
is not misclassified as potentially trustworthy loopback, then restores the
original preference in `finally`. A temporary browser-scoped blocked-camera
permission and one ETP exception are both removed in `finally`. The valid-HTTPS
row loads fixed `https://example.com/` only and sends no user or browsing data.

The historical #37 matrix passed before ADR-059 merged the two visible rows.
ADR-059 adds focused state, source, accessibility, resource, build, and health
checks and updates the real harness to compare both custom masks with
`#trust-icon-container` for HTTP, HTTPS, ETP exception/restore, internal, and
network-error states. That updated real-Firefox run is **not run**.

The 2026-08-28 Firefox 154.0.1 permission-transition regression reproduces the
parent-first clear order and passes after the bridge correction. A
corrected-package real-Firefox new-tab run remains **not run**. See
`docs/research/firefox-154-urlbar-coverage-permission-transition.md`.

Evidence: ADR-031, ADR-059,
`docs/research/firefox-153-urlbar-coverage.md`,
`docs/research/firefox-153-154-unified-trust-shield.md`, and
`docs/research/firefox-154-urlbar-coverage-permission-transition.md`.

### 6.4.1 Native Urlbar suggestions/providers — focused automation and Firefox 154/155 probes complete; release matrix pending

ADR-061 reuses Firefox's existing per-window `gURLBar` query-context builder,
parent controller, shared provider manager, result objects, and `pickResult`
execution. The focused matrix validates:

- no project search engine, provider, endpoint, ranking, provider-name export,
  payload serialization, or direct frontend navigation path;
- bounded immutable result snapshots, closed type/source enums, validated local
  icon schemes, and text/property-only rendering;
- exact native-controller restoration on success and synchronous throw;
- incremental and empty replacement batches, exact-context cancellation, query
  replacement, late-callback rejection, same-query active-selection retention,
  and deterministic handle/native-input disposal;
- ADR-079 first-empty/second-result zero-prefix recovery, a maximum of one
  warm-up retry, genuine empty completion after that retry, and no retry for a
  replaced or canceled context or non-empty query;
- current-query opaque action tokens plus malformed, stale, removed,
  foreign-query, and normal/private cross-window rejection;
- direct `pickResult` execution, search-mode follow-up queries, conservative
  rich/unknown native handoff, and raw Enter submission with no selection;
- ADR-085 Firefox 154 positional versus 155 options-based picking, current
  selected-browser ID validation, cleanup on missing ID/native throw, and
  draft-preserving native handoff for 155's asynchronous search-mode rows;
- one ARIA combobox/listbox, stable active descendant, Arrow Up/Down, Home/End,
  Page Up/Down, Enter, pointer hover, left/middle click, one polite status
  output, active-option nearest scrolling, bounded list geometry, forced-colors,
  and responsive rules;
- a search-first hierarchy with persistent Fennevia identity, no decorative
  Enter glyph, routine count/idle copy visually hidden but still announced,
  visible exceptional/loading states, subdued source metadata, and one compact
  Trust/permission/native-Urlbar utility strip;
- modified navigation keys do not consume `Shift+Arrow`, `Shift+Home`, or
  `Shift+End` text-selection gestures;
- ordinary close, tab/environment close, explicit native handoff, failure, and
  unmount cleanup without logging or persisting query/result text.

Two focused Firefox 154.0 BuildID `20260812182057` runs use installed production
artifacts. `--urlbar-provider-probe` observed one complete
`started -> results -> finished` lifecycle, at least one result/type/source,
exact controller restoration, a closed native view, and zero native/selectable
rows. `--urlbar-suggestions-probe` opened Fennevia's panel, projected one fixed
`about:preferences` direct result, linked `aria-activedescendant`, executed it
with Arrow Down plus Enter through `pickResult`, closed the popup, kept the
native view closed with zero rows, and restored the controller before and after
execution. Both runs shut down cleanly with zero first-party script errors and
emitted only fixed enums, counts, and booleans.

The 2026-09-06 corrected-package run on Firefox 155.0.1 BuildID
`20260903215306` and regression run on 154.0.1 BuildID `20260824154132`
add pointer URL execution to the existing keyboard production-panel probe.
`tests/firefox-urlbar-compatibility-probe.mjs` also checks a real 155 engine-mode
result: custom projection keeps the native view closed, activation closes the
custom panel and retains the native draft/focus, native Down opens suggestions,
and Firefox owns subsequent engine selection and asynchronous continuation.
The ordinary SEARCH row also executes to the fixed loopback query while the
custom panel keeps the native view closed. The prior default engine is restored
and the loopback-only engine fixture is removed in `finally`. The probe now
rejects structured first-party error records as well as unhandled script errors, so a
caught bridge error cannot produce a false pass. Both versions pass the current
three-column compact utility geometry. The final 155 full lifecycle plus
Browser Toolbox, native recovery, navigation, tabs, bookmarks, and downloads
checks also pass; see `docs/research/firefox-155-compatibility.md` for commands
and the exact remaining provider, session, visual, and release limits.

The 2026-08-23 release-candidate suggestions rerun additionally observed two
real Firefox Urlbar coverage items. The optional second footer row was present,
the primary copy remained 14.85px high, the complete footer remained 69.90px
high, the native-access target remained 32px, and the trust/permission row
remained two columns and 48.65px high. This is historical evidence for the
superseded pre-2026-08-26 composition, not validation of current geometry. The
current probe requires three same-row utility columns at ordinary width, no
capability-badge row, a compact utility-strip bound, and the retained native
access target. That updated layout run was not run in the August record; the
focused 154.0.1/155.0.1 geometry checks above passed on 2026-09-06.

The final production-artifact rerun initially exposed a real incremental batch
race: a later batch for the same query reset the active option after Arrow Down,
and the probe timed out. The current UI preserves a bounded active index within
the same query revision and resets only for a new query/non-result state; the
harness resolves the current keyed option. The rebuilt artifact then passed the
same probe. This is recorded as a found-and-fixed failure, not a retroactive
first-pass success.

The 2026-08-26 owner report adds a separate first-open zero-prefix case: the
first panel open completed empty while the second produced Top Sites. ADR-079's
focused fixture now requires the bridge to suppress that intermediate empty
state and repeat only the first eligible completed empty-string query once
through Firefox's existing manager. A second empty result must settle normally.
The updated real Firefox 154 first-open zero-prefix run is **not run**; see
`docs/research/firefox-154-first-zero-prefix-urlbar-query.md`.

The combined 2026-08-26 search-first composition and ADR-079 source passed the
complete `npm run verify` gate with 424/424 Node tests, 88.44% line coverage,
80.87% branch coverage, 95.62% function coverage, every fixed PowerShell 7
suite, dependency audit, deterministic frontend/bridge builds, and 14/14
accepted production artifacts. The fixed-list suite also passed under Windows
PowerShell 5.1. These checks do not establish current real-Firefox geometry or
the first-open runtime ordering.

The original ADR-061 ordinary gate passed with 316 Node tests, 87.45% line and
95.10% function coverage, the fixed PowerShell suites under both PowerShell 7
and Windows PowerShell 5.1, deterministic builds, dependency audit, and all 14
production artifacts accepted.

Those runs do not prove every enabled provider. Search suggestions appear only
when Firefox's own Search Suggestions provider, engine, prefs, private policy,
and current network conditions publish them; Fennevia adds no fallback engine
or request. Full qualification still covers Firefox 153, history,
bookmarks, open/switch tabs, autofill, keyword, extension/omnibox, actions,
search suggestions enabled/disabled and remote allowed/denied, one-offs/search
modes, rich results/native handoff, rapid replacement/close, pointer and
assistive-technology operation, second/private windows, responsive/a11y
environments, Browser Toolbox ownership, and failure injection. Record each as
passed, blocked, or not run rather than inferring it from the focused probes.

Evidence: ADR-061 and
`docs/research/firefox-153-154-native-urlbar-suggestions.md`.

### 6.5 Configured-side bookmarks — validated for #14; ADR-064 focused extension

Validate:

- empty roots and large bounded trees;
- root selection and nested folder expansion;
- lazy/bounded child loading;
- long/empty/Unicode/bidirectional titles;
- separator, malformed, stale, deleted, and missing-parent state;
- native create, rename, move, reorder, and remove while hidden/open;
- current-tab and supported new-tab opening;
- middle-click new-tab opening with `mousedown` autoscroll prevention and
  without selecting the new tab;
- Firefox-cached favicon success, missing/throw fallback, malformed/non-raster/
  oversized rejection, DPI width bounds, property-only image assignment, and
  no URL-bearing diagnostics; the sanitized image stays hidden until load and
  then exclusively replaces its adjacent packaged fallback, while error
  restores the fallback without a second painted layer;
- unsupported/special scheme policy;
- observer event bursts without continuous polling;
- keyboard traversal and focus stability during live changes;
- pointer right-click plus Context Menu key/Shift+F10 on bookmark/folder rows;
- current/new-tab, expand/collapse, and fixed Manage Bookmarks actions;
- bounded menu placement, Arrow/Home/End/Escape, focus restoration, outside
  pointer/window-blur close, and exact configured-edge popup-hold/listener cleanup;
- no bookmark title, URL, folder contents, or user-data identifier in normal
  logs/persistence;
- native Library, `Ctrl+D`, dialogs, and management paths retained;
- Places capability/query/observer/surface failure.

The unit matrix covers fixed four-root translation, 32-item paging and
last-page normalization, lazy branches, depth/expansion behavior, code-point
title bounds, separators, stale/foreign IDs, event bursts, descendant-handle
release, supported and rejected schemes, private opening, cleanup, and
capability failure. The real harness creates only fixed
GUID test fixtures in the marker-owned profile, mutates them through native
`PlacesUtils.bookmarks`, and removes them in `finally`. It verified hidden
create, open rename/URL change, move, reorder, focused delete, current-tab and
Ctrl+Enter new-tab opening, keyboard traversal, and no URL-bearing panel DOM.

The ordinary and Browser Toolbox runs passed in the initial normal window, a
second normal window, and a private window. The bridge recovery wrapper now
injects a missing Places capability in addition to base/tabs/navigation
failures, proves native UI and zero project hosts, restores the exact committed
hash, and then reruns ordinary startup. Frontend missing/throwing bundle
recovery passed after the bookmark component was added. Evidence: ADR-029 and
`docs/research/firefox-153-bookmarks-surface.md`. The added Library owner and
row context-menu unit/static matrix passed; its real Firefox rows are **not
run**. Evidence: ADR-055 and
`docs/research/firefox-153-154-panel-context-actions.md`.

ADR-064 adds focused bridge/state/static tests for the optional favicon
capabilities and `favicon-changed` all-scope refresh. Its real Firefox cache,
theme/DPI, failure-fallback, middle-click, and swapped-side rows are `not run`;
see
`docs/research/firefox-154-configurable-panels-bookmark-favicons-status.md`.

ADR-066 adds the shared exclusive-load presentation contract to both bookmark
and tab favicons. Its focused state/static tests pass; the real Firefox cached
favicon, theme/DPI, swapped-side, and failure-fallback rows remain `not run`.

### 6.6 Bottom downloads — validated for #32

Validated:

- one and multiple known-size downloads;
- mixed known/unknown sizes;
- zero-byte, very small, and very large items;
- active, paused/resumed through native UI, failed, canceled, and succeeded;
- starts/completions while hidden;
- rapid view/event bursts;
- determinate/indeterminate aggregate semantics;
- hidden updates without unsolicited reveal;
- accessible progress state;
- no filename, source URL, full path, private marker, or named byte count in
  normal diagnostics;
- native Downloads panel, notification, reputation, and safety UI retained;
- Downloads module/view/subscription/surface failure.
- bottom-panel disable removes pointer/keyboard reveal and restores focus while
  the anonymous bridge and Firefox-native paths remain usable; re-enable uses
  the same controller and trigger.

The real fixture adds native records to the current PUBLIC or PRIVATE list
without starting a transfer or creating a target file. It validates 25/50/41
percent known progress, mixed indeterminate progress, zero/one-byte/5-GiB
records, pause/resume, terminal states, six-item burst bounds, hidden updates,
shared keyboard reveal/Escape, and exact removal. It alternates the custom
surface with Firefox's native Downloads panel and proves source/path sentinel
values never enter the DOM. Normal, second, private, Browser Toolbox, frontend
unmount/remount, missing Downloads capability, hard-disable/re-enable, and
artifact restoration passed. Evidence: ADR-030 and
`docs/research/firefox-153-downloads-surface.md`.

### 6.7 Single-line toolbar and native handoffs — focused automation complete, real Firefox pending

ADR-037 and ADR-042 add focused unit/static/build coverage for:

- exact validation of the ten fixed browser-tool action names and ten fixed
  availability booleans;
- twenty required per-window Firefox capabilities plus one optional
  translations owner;
- popup actions requiring a project-owned host and refusing native-toolbar
  reveal;
- Trust `showPopup()` without using collapsed-navbar `checkVisibility()` as a
  feature-gate, and host-open of `#trustpanel-popup` when `showPopup` throws
  after initialize;
- permission `setAnchor` plus owner `openPopup`, with host-open of
  `#permission-popup` when the owner throws; Downloads `initialize` plus
  `#downloadsPanel` `openPopup`; Unified Extensions toggle plus re-anchor; and
  application-menu `ensureReady` plus `PanelMultiView.openPopup` (screen-rect
  routed through `panel.openPopup` after `#showMainView`), ignored `popuphidden`
  during that open, then last-resort `PanelUI.show()` and measured placement;
- Firefox `FullPageTranslationsPanel.open(event)` delegation, exact trigger
  event preservation, lazy panel creation after the owner has already returned,
  and host routing held through the actual
  `#full-page-translations-panel` `popupshown`; missing owner disables only
  Translate;
- pre-open host-surface positions (`after_start`/`after_end` on Top,
  `before_start`/`before_end` on Bottom, `end_before`/`end_after` on Left,
  `start_before`/`start_after` on Right, address overlay `after_end`, otherwise
  the action default), selected from the host's client half;
- final host/direction passed directly through `PanelMultiView.openPopup` for
  application menu and Trust, restoration of the Trust route, and no
  post-`popupshown` movement when Firefox accepted the project host;
- measured compatibility placement for owner-rejected anchors, with finite
  restored-window origin/client measurements, preferred/opposite fit
  selection, larger-space selection when neither fits, exact opening-axis
  adjacency with permitted client overflow, and malformed-geometry
  directional `moveToAnchor` fallback;
- NativeUi token-listed and Fennevia-anchored panels that do not set
  `data-fennevia-native-ui-revealed`; ADR-056 supersedes the older blanket
  toolbox-doorhanger reveal behavior for non-security popups, while ADR-057
  pre-anchors shared security notifications before first open and retains
  complete native reveal as fallback; see section 6.11;
- edge `setPopupHeld` plus address-overlay keep-open for popup actions;
  Settings, customization, and complete original-toolbar still dismiss then
  delegate;
- owner re-resolution at action time, host rejection, malformed input/result,
  privacy-safe error symbols, pending-action accounting, popuphidden cleanup,
  and idempotent disposal;
- one-row top-surface selectors, packaged Firefox XHTML mask spans, reviewed
  project-SVG exception containment, progressive disclosure,
  loading/focus/disabled states, reduced motion, forced colors, and
  deterministic generated artifacts;
- one fixed no-input Firefox icon allowlist covering exact native-equivalent
  top, tab, popup, bookmark, download, customize, and fixed widget meanings;
  Settings resolves to `chrome://global/skin/icons/settings.svg`, Firefox bytes
  are not copied, and obsolete text-symbol equivalents are absent;
- one semantic Trust entry at the leading edge inside the left address frame,
  one popup Trust row, exact fixed Firefox icon URIs rendered as masks, closed
  state priority, combined accessible labels, and retained dual bridge actions;
- ten-rule native activation CSS, retained native caption nodes, project-owned
  top-row window controls, content gutter, and exact rule-count failure;
- panel drag/no-drag declarations, edge-to-panel contact, transient shortcut
  overlay, `top > sides > bottom` collision policy, and shared native-window-
  drag suppression from Firefox's drag-region start through its synthesized
  mouse-up so left/right drag release cannot reveal the top edge;
- ADR-043 2px gutter load/download lights, idle health nodes, anonymous
  download-width mapping, full-width activity pulse (not a fake load percent),
  reduced-motion static beam, and provenance checks that reject the
  old-project neon IDs/hex/hue-rotate/z-index.
- ADR-064 independent top/bottom `loading`/`downloads`/`off` source routing,
  default compatibility, subscription switching, and off-state absence; plus
  the active-only bounded native status capsule and forced-colors rule.

The user requested a fast handoff and will test the browser manually. Therefore
the following are `not run`, not passed: cold-start flash, real unified Trust
shield/state and Trust/permission/Downloads/extension/menu popup placement and lifetime
against a collapsed navbar, original-toolbar pinned widgets, customization
enter/exit, caption commands/placement, window drag release, corner twitch,
narrow/short/maximized/fullscreen/high-DPI layout, second/private windows,
emergency fallback, and live gutter-light painting during selected-tab load
and active downloads. The complete checklist is in
`plans/004-single-line-toolbar-ui-ux.md`; implementation/source evidence is in
`docs/research/firefox-153-single-line-toolbar-handoffs.md`,
`docs/research/firefox-153-native-popup-anchoring.md`, and
`docs/research/firefox-153-gutter-progress-lights.md`. The drag-release
correction and exact Firefox 153/154 Windows event source are recorded in
`docs/research/firefox-153-154-side-panel-window-drag-release.md`.
The later adaptive-popup correction adds pre-open direction/alignment,
no-second-move, restored-window, all-edge, all-action, oversized-adjacency, and
directional-fallback automation; its real Firefox/subview matrix remains `not
run` in
`docs/research/firefox-154-adaptive-application-menu-placement.md`.

### 6.8 Nav-bar widget mirror — focused automation complete, real Firefox pending

ADR-044 (#64) adds focused unit/static/build coverage for:

- read-only `CustomizableUI` nav-bar enumeration mapped to ordered widget
  snapshots with opaque handles, the fixed skip list, and special placements
  (spring/spacer/separator) as non-interactive gaps;
- extension widget mapping: name label, bounded tooltip, `moz-extension://`
  icon URL parsing from `--webextension-toolbar-image`, rgba-only badge
  text/colors, disabled state, and privacy assertions that widget/extension
  ids never enter the serialized snapshot;
- live or version-aware packaged Firefox built-in icon URLs, a fixed native
  presentation-token fallback before the narrow generic fallback, plus ADR-046
  localized names (palette node / Fluent / `getLocalizedProperty`) and bounded
  `chrome://` / `resource://` CSS-mask rendering;
- coalesced revision snapshots from CustomizableUI listener events and the
  bounded attribute `MutationObserver`, including customize-exit re-read and
  no-change suppression;
- missing `CustomizableUI` degrading to an unavailable **optional** capability
  (`available: false`, empty widgets) without failing creation or health;
- extension and built-in wrapper-view activation through
  `PanelUI.showSubView(viewId, host, event)` anchored on the project host,
  popup hold publication, and same-widget toggle-close;
- delegated static-widget activation: Account preserves
  `gSync.toggleAccountPanel` state/CTA work while routing `PanelUI-fxa` to the
  project host, Library opens `appMenu-libraryView` on that host, and All Tabs
  initializes and invokes `gTabsPanel.showAllTabsPanel` through a temporary
  visible host before restoring the original owner anchor;
- native Bookmarks Menu / Share Tab / Send Tab `type="menu"` shape opening its
  existing Firefox-owned `menupopup` through `openPopup(host, options)`;
- compound Zoom, Edit, and Profiler snapshots with bounded unique child
  handles, semantic grouped buttons, parent/child disabled mapping, missing
  child degradation, all three native Zoom child commands, live reset-label
  percentage republishing, and Profiler main/dropmarker command-versus-view
  routing;
- remaining simple built-in activation through the native node command with
  `moveToAnchor` re-anchoring of node panels and bounded-timeout `false`
  settlement when no panel appears;
- stale-handle, foreign-host, and empty-handle rejection with privacy-safe
  typed diagnostics;
- deterministic disposal of the CustomizableUI listener, MutationObserver,
  popup listeners, pending waiters, handle registry, and any held panel;
- adapter validation (including bounded part arrays), trigger-event forwarding,
  revision reduction, popup forwarding, listener/dispose idempotence, and
  invoke result checks.

The following are `not run`, not passed: real mirroring of an installed
extension (icon, badge, popup), customize-mode pin/unpin round-trips,
extension install/removal/disable while a window is open, private-window
presentation of non-private-allowed extensions, second-window independence,
badge updates from live extensions, and overflow scrolling inside the
flexible top widget zone on narrow layouts. Also `not run`: Account in
signed-out/unverified/signed-in states, Library and All Tabs placement,
Bookmarks/Share/Send native menus, Zoom/Edit child commands, Profiler
main/dropmarker behavior, live Zoom percentage rendering after zoom and tab
changes, and popup placement for each from all four edges in Firefox 153/154.
Implementation/source evidence is in
`docs/research/firefox-153-toolbar-widget-mirror.md` and
`docs/research/firefox-153-154-toolbar-widget-activation.md` and
`plans/005-topbar-widget-mirror.md`.

### 6.9 Fennevia-owned customize mode — focused automation complete, real Firefox pending

ADR-045 adds focused unit/static/build coverage for:

- version-1 flat four-zone snapshots as migration input and the deterministic
  ADR-084 version-2 default. Live nav-bar items remain palette candidates.
- opaque palette tokens for unused/placed CustomizableUI widgets, fixed
  project feature/control widgets, and Fennevia `show-bookmarks` /
  `show-downloads` / `show-translate` widgets
  (`show-downloads` opens Firefox's `#downloadsPanel`; `show-translate`
  delegates to Firefox's built-in translation panel), and spacer/spring/separator
  specials, with the fixed skip list (including Unified Extensions and app-menu
  buttons already represented by fixed Fennevia controls);
- versioned `fennevia.customize.layout` / `fennevia.customize.style` /
  `fennevia.customize.panels` JSON bounded to 16 KiB each, fail-safe parse, and
  preference-observer republish;
- v1 migration at 48 entries per edge, explicit reset for an over-capacity
  tree and adapter acceptance of two rows of 24 and 25 spacers. The current
  limits are 48 direct children, 128 total nodes and 256 palette entries.
- stale edits before the scheduled refresh, rejected destinations, silent
  native refusal, write failure and restoration of exact placements. An
  unrecoverable rollback must return control to Firefox.
- path-based add/move/remove, container-axis,
  duplicate-setting, confirmed clean, reset-layout, style, and panel operations
  with the existing revision policy where applicable;
- bounded adopt/restore writes: `addWidgetToArea(id, "nav-bar")` for widgets
  with no live node, restore to `AREA_ADDONS` for extensions and
  `removeWidgetFromArea` otherwise;
- style tokens for theme, accent, panel surface, chrome background, text,
  border, blur, radius, density, surface opacity, saturation, shadow, motion,
  font size, in-window hide delay, window-leave hide delay, temporary reveal
  duration, shortcut-tip duration, and trigger thickness,
  including NativeUi `--fennevia-chrome-background` on
  `:root#main-window` and skip of color overrides under forced colors /
  motion duration under reduced motion;
- ADR-054 interaction bounds and defaults (300 ms in-window and 800 ms
  window-leave within 100–5,000 ms, 1,200 ms within 400–10,000 ms, 600 ms
  within 0–10,000 ms, and 12 CSS px within 6–24 CSS px), additive loading of
  older version-1 style prefs, null/non-null pointer-destination routing plus
  window-blur fallback, zero-disabled shortcut tips, pending-hide timer
  rearming, shared CSS/arbitration trigger input, and no second timer or
  preference;
- empty style colors resolving to Firefox chrome design-system tokens
  (ADR-051) rather than a private RGB palette;
- missing `CustomizableUI` hiding zones and missing `Services.prefs` disabling
  editing, neither joining activation health;
- privacy assertions that widget ids never enter the serialized frontend
  snapshot and that style tokens apply as a fixed CSS custom-property set on
  the frame root plus NativeUi `--fennevia-chrome-background` on `:root`;
- ADR-046 palette presentation: unused XUL nodes resolved from
  `gNavToolbox.palette`, a dedicated sync `Localization` (pinned
  `browser`/`sidebar`/`appmenu`/`screenshots` FTL plus allowlisted chrome
  localization links; `document.l10n` is async after startup) /
  `getLocalizedProperty` names, CSSOM / pinned `list-style-image`
  chrome/resource URLs, no `wrapper.forWindow` call, and
  CSS-mask rendering rather than `<img src>` for built-in icons;
- deterministic disposal of the CustomizableUI listener, preference observer,
  MutationObserver, popup listeners, pending waiters, handle/token registries,
  and frame style properties.
- ADR-047/ADR-074 live recursive HTML5 drag-and-drop: customize session
  popup-holds all four edges, opaque drag payload, drop mapping to bounded
  path add/move/remove,
  keyboard Delete/Ctrl+Arrow/palette Enter, and popup-close re-hold.
- ADR-064 version-1 migration defaults plus ADR-074 strict independent
  Left/Right/Bottom enablement and top/bottom activity-light sources; disabled
  edge state survives global suppression/re-enable and Top has no toggle.
- ADR-077 panel-pref version-3 round-trip, v1/v2 in-memory migration,
  four-value validation, default/reset behavior, runtime mode switching,
  ordinary single-surface exclusivity, preserved multiple holds, popup
  priority, and the existing-timer `new-tab-highlight` exception;
- ADR-068 `allowCompactWindow` default false, missing-key defaults, NativeUi
  ten parsed rules, compact-window attribute on/off plus dispose restore, and
  the customize drawer tablist (widgets/Guide/panels/interaction/appearance)
  with Arrow/Home/End.
- ADR-074 strict version-2 recursive layout parsing/serialization, version-1
  in-memory migration, three-level/48-child/128-node/64-adopted bounds,
  layout-local instance ids, path lookup/insertion/move/removal, same-parent
  boundary correction, cycle rejection, mandatory reachable Customize, and
  zero-or-one-child Center/Expanded/Padding wrapper validation;
- ADR-082 closed Row/Column content padding: missing/`none` default omission,
  `standard` round-trip, invalid value/target rejection, ordinary effective
  snapshot, revision-guarded edit, and strict 16 KiB persistence;
- ADR-084 deterministic native-v2 fresh/reset/fallback composition with the
  empty Top Expanded region, standard-padded tabs-side Address Row,
  site-status Address and integrated-New-Tab styles, expanded Tabs, trailing
  Separator, tabs-side swap preservation, no implicit live nav-bar mirror,
  valid-v1 order/adoption migration, and valid saved-v2 ownership;
- recursive ordinary projection and rendering for navigation, Trust/address,
  Tabs, Bookmarks, Downloads status, Firefox handoffs, private indicator,
  window controls, Row/Column, Center/Expanded/Padding, Separator, Space, and
  Flexible space on all four roots, with raw Firefox ids absent from snapshots
  and drag payloads;
- Flutter-style flow CSS: Row/Column owns bounded space, ordinary children keep
  natural main-axis size and start order, cross-axis content is centered, and
  only Expanded/Flexible space grows into remaining main-axis space; optional
  standard container padding reuses `--fennevia-space-2` without changing that
  flex contract;
- fixed Top/Bottom Row and Left/Right Column base-flow rendering, including
  compatibility promotion of a sole same-axis root container, redirected root
  drops, blocked move-out, subdued ordinary outlines, compact empty-root
  affordances, and a natural-width address launcher;
- persistent subtle blue boundaries on every non-empty editable customize node,
  with deepest-hover/selected emphasis, distinct keyboard focus rings, and
  compact structural labels, while active drop targets retain the focus-color
  outline;
- nearest-container orientation for tab ARIA/keyboard/drag/overflow geometry
  and axis-aware Bookmarks, Downloads, address, tools, and window-control CSS;
- narrow Top overflow keeps a pointer-transparent `--fennevia-space-3`
  block-end strip out of Firefox's window-drag region while preserving the
  existing drag declarations on the remaining empty panel and explicit layout
  spaces;
- one bounded axis-aware root for Tabs, Bookmarks, and Downloads, with Tabs'
  summary plus strip treated as one child, zero-minimum shrinkable partitions,
  intrinsic horizontal New Tab, full-width vertical New Tab, and bounded
  horizontal Bookmarks/Downloads/Address overflow;
- ADR-080 responsive source contract: the 560 CSS px tier is independent of the
  compact-window attribute, preserves the ordinary lone-side pointer-exit
  corridor, gives Bottom a full-width lane, splits dual sides from visible or
  reserved-enabled attributes, bounds Row overflow/focus scrolling and narrow
  feature controls, re-anchors side hints, and clamps customize; the 360 CSS px
  tier alone restores full available lone-side width and denser fixed lanes;
- opt-in compatible duplicate placement, including simultaneous Top/Left
  window controls, with stateful feature singletons, always-repeatable
  Row/Column/Center/Expanded/Padding/Separator/Space/Flexible space, shared native activation owners,
  and restore only after the last adopted instance;
- independent Left/Right/Bottom enablement with no Top toggle, rejection of
  disabling the only Customize edge, ordinary-mode empty-edge disablement, and
  customize-mode re-enable/hold of every preference-enabled empty root as a
  labelled pointer-drop and keyboard-add target;
- confirmed `clean-layout`: Cancel issues no operation; Confirm restores every
  adopted Firefox widget, empties all four roots, preserves panel/style/
  interaction and duplicate settings, and persists only one Top Customize;
- visible and keyboard move-before/after/into/out/remove alternatives, focus by
  instance id, and scoped empty-space window dragging for Separator/Space/
  Flexible space/empty containers/gaps with interactive descendants and the
  active editor forced no-drag;
- shared opaque drag-lifecycle notification plus real-boundary `dragleave`
  cleanup, so every panel/palette preview clears after exit, drop, cancel, drag
  end, customize close, and disposal instead of retaining a stale blue outline;
- ADR-076 session-wide selection: one validated ephemeral instance id across all
  four roots, cleared on close/dispose, with in-node toolbars and Style fields
  absent from recursive sizing;
- ADR-076 floating inspector: rendered once by the Top root after the central
  drawer, above edge/context-menu stacking levels, with localized
  move/containment/axis/remove, conditional Style controls, and ADR-082's
  labelled Row/Column Content padding selector;
- finite inspector placement for every edge, viewport clamping, central-drawer
  obstacle avoidance, invalid-geometry rejection, scroll/window/element resize
  updates, and deterministic listener/observer cleanup;
- inspector drag dodge through the existing opaque lifecycle: every active
  palette/layout/zone widget drag keeps selection and the inspector mount but
  applies zero opacity plus `pointer-events: none`, allowing the recursive drop
  target underneath to receive hit testing; the shared terminal signal restores
  it without changing the central palette removal target;
- ADR-084 customize backdrop: one Top-root conditional element below edge
  panels/drawer/inspector, 48% dark mix, pointer-active and native-window-
  no-drag, non-focusable/assistive-hidden, absent after close and disposal, and
  no Firefox content-DOM `inert`, mutation, observer, host, or persisted state;
- inspector keyboard behavior: direct node selector, Enter transfer, Escape
  and explicit close that remain dismissed while focus returns to the
  non-selecting outer node anchor, selected-node removal fallback, visible
  focus, reduced motion/transparency, and forced-colors distinctions;
- customize geometry parity: persistent/hover/selected boundaries are absolute
  paint-only overlays inside existing node boxes, with no edit-mode layout
  border or minimum dimension changing Row/Column/widget measurement;
- ADR-075 drag presentation: bounded axis-aware preview sizes, clamped
  pointer-relative drag-image anchors, exact root/nested insertion slots,
  source placeholders, stable pre-preview geometry, bounded edge autoscroll,
  changed-destination announcements, reduced-motion animation removal, forced-
  colors distinctions, and terminal cleanup through the existing opaque drag
  lifecycle;
- ADR-075/ADR-078 editor discovery: single-node selection with Escape priority,
  persistent selection, localized action/drop/status text, palette
  search over localized labels, closed All/Main features/Fennevia/Firefox/
  Layout filters, result/destination feedback, no-result state,
  click/Enter/Space addition, and layout-node removal by dropping back on the
  palette;
- ADR-078 feature-first palette presentation: validated `feature` and
  `feature-companion` kinds plus closed semantic feature groups, fixed
  Address/Trust, Tabs/New Tab, Bookmarks/Show Bookmarks, and Download
  status/Show Downloads ordering, adjacent wide/compact responsive slots
  without DOM/focus reordering, primary-only full-row flow, companion-only
  normal flow, ordinary classification for companions whose primary is already
  placed, narrow stacking, no empty reserved columns, and no disabled singleton
  substitutes;
- ADR-078 customize composition regression: the introductory destination field
  keeps a readable CJK label instead of collapsing one character per line, and
  incomplete feature groups cannot create a far-edge orphan or pair an
  unrelated regular tile with a primary feature;
- ADR-078 optional static Guide: fifth-tab ARIA wiring, sequential headings,
  text-equivalent base-flow/recipe diagrams, definitions for every structural
  widget and wrapper, paired-feature guidance, responsive reflow, forced-color
  treatment, and no state, privileged access, or remote content;
- customize-session close through the close button, `Escape`, and environment
  change reaches one shared Top-surface dismissal path, restores or blurs the
  prior project focus without refocusing Customize, clears the focus hold, and
  does not require a later selected-content click before auto-hide;
- ADR-075 per-instance styles: a closed widget/style registry, additive old-v2
  defaults, canonical omission of explicit defaults, invalid/incompatible
  style rejection, revision-guarded `set-node-style`, ordinary effective-style
  projection, Address with the existing Trust owner in one capsule, and Tabs
  with the existing trailing New Tab action while standalone widgets remain.

The current ADR-074 source passed the complete `npm run verify` gate on
2026-08-25 with 395/395 Node tests, 87.92% line coverage, 80.29% branch
coverage, 95.37% function coverage, every fixed PowerShell 7 suite, dependency
audit, deterministic frontend/bridge output, and 14/14 accepted production
artifacts.

The current ADR-075 source passed the complete `npm run verify` gate on
2026-08-25 with 406/406 Node tests, 88.19% line coverage, 80.52% branch
coverage, 95.47% function coverage, every fixed PowerShell 7 suite, dependency
audit, deterministic frontend/bridge output, and 14/14 accepted production
artifacts.

The current ADR-076 source passed the complete `npm run verify` gate on
2026-08-25 with 411/411 Node tests, 88.22% line coverage, 80.56% branch
coverage, 95.48% function coverage, every fixed PowerShell 7 suite, dependency
audit, deterministic frontend/bridge output, and 14/14 accepted production
artifacts. That gate includes the dismissal focus-loop and persistent
paint-only boundary follow-up. No real-Firefox result is inferred from those
checks.

The current adaptive-native-popup and customize-close follow-up source passed
the complete `npm run verify` gate on 2026-08-25 with 416/416 Node tests, 88.29%
line coverage, 80.67% branch coverage, 95.51% function coverage, every fixed
PowerShell 7 suite, dependency audit, deterministic frontend/bridge output, and
14/14 accepted production artifacts. No real-Firefox result is inferred from
those checks.

The ADR-078 customize-palette and layout-Guide source passed the complete
`npm run verify` gate on 2026-08-26 with 421/421 Node tests, 88.47% line
coverage, 80.85% branch coverage, 95.62% function coverage, every fixed
PowerShell 7 suite, dependency audit, deterministic frontend/bridge output, and
14/14 accepted production artifacts. The gate includes incomplete-pair and CJK
destination-label regressions. No real-Firefox result is inferred from these
checks.

The ADR-080 narrow-window panel source passed the complete `npm run verify`
gate on 2026-08-26 with 425/425 Node tests, 88.44% line coverage, 80.87% branch
coverage, 95.62% function coverage, every fixed PowerShell 7 suite, dependency
audit, deterministic frontend/bridge output, and 14/14 accepted production
artifacts. The complete fixed-list suite also passed under Windows PowerShell
5.1. Its focused source regression proves that the ordinary 560 CSS px tier
retains the lone-side pointer-exit corridor and that full available lone-side
width exists only in the 360 CSS px tier. No real-Firefox result is inferred
from these checks.

The ADR-082 address-editing value, Row/Column padding, and later tokenized
launcher-spacing source passed the complete `npm run verify` gate on
2026-08-27 with 433/433 Node tests, 88.66% line coverage, 81.29% branch
coverage, 95.71% function coverage, every fixed PowerShell 7 suite, dependency
audit, deterministic frontend/bridge output, and 14/14 accepted production
artifacts. The launcher-spacing follow-up reran that complete gate with the
same pass counts, and the complete fixed-list suite also passed again under
Windows PowerShell 5.1. No real-Firefox result is inferred from these checks.

The later non-Top block-spacing and ADR-083 narrow Top scrollbar-guard follow-up
passed its focused frontend regression 10/10 and reran the complete gates with
the same 433/433 Node tests, coverage, deterministic build, 14/14 accepted
artifacts, and PowerShell 7/Windows PowerShell 5.1 fixed-list results. Real
Firefox scrollbar and adjacent window-drag behavior remain `not run`.

ADR-084's deterministic owner default, parent-owned URL inline alignment, and
customize backdrop passed the focused layout/toolbar/frontend run 53/53. The
complete `npm run verify` gate passed with 433/433 Node tests, 88.71% line
coverage, 81.37% branch coverage, 95.79% function coverage, every fixed
PowerShell 7 suite, dependency audit, deterministic frontend/bridge output,
and 14/14 accepted production artifacts. The complete fixed-list suite also
passed under Windows PowerShell 5.1 on 2026-08-28. README media checks resolved
all seven references and matched each PNG's recorded SHA-256 and dimensions.
These automated/source/media checks do not establish any real-Firefox visual
or pointer behavior.

The `0.18.0-beta.1` Firefox 154.0.1 release-integration correction added the
normalized native query-value and Application Menu popup-semantic regressions.
The complete `npm run verify` gate passed with 435/435 Node tests, 88.71% line,
81.37% branch, and 95.79% function coverage; all fixed PowerShell 7 and Windows
PowerShell 5.1 suites; deterministic artifacts; dependency review; and the
14/14 production scan. Its clean lifecycle, Browser Toolbox ownership,
provider/suggestion probes, fail-open matrices, and SessionStore rehearsal also
passed in the marker-owned Firefox 154.0.1 profile. Package, performance, and
publication evidence is kept in the release validation record.

The following are `not run`, not passed: live Fennevia customize drawer against
a collapsed navbar; recursive Row/Column creation, nesting, orientation,
natural-child/start alignment, `Expanded > Center`, Padding, wrapper drop and
capacity behavior, and
four-edge placement round-trips; **drag from the palette into an initially
empty enabled edge and back**; Clean-all Cancel/Confirm behavior and immediate
repopulation of the resulting empty edges; compatible Top/Left duplicate
window controls; dragging across several panels, abandoning with Escape or
outside the window, and verifying every blue target outline clears; persistent
customize boundaries with hover/selected emphasis, keyboard focus rings, and
the single floating inspector in deeply nested layouts; pointer-relative drag
images, exact insertion previews,
autoscroll, selection/Escape priority, palette search/categories, feature/
companion adjacency, Guide content/reflow, and live screen-reader
announcements; single-inspector placement on every edge,
central-drawer non-overlap/fallback stacking, 100%/200% text or UI scaling,
focus transfer/restoration, drag-time dodge and restoration after drop/Escape/
outside-window cancellation, reduced motion/transparency, and forced colors;
Row/Column Content padding None/Standard alignment against Tabs and other
large feature widgets; the owner default's Address/Tabs/Separator geometry and
tabs-side swap; composable launcher parent-owned inline and non-Top block
breathing room without URL panel spacing changes; customize backdrop darkness,
website click/right-click/wheel interception, panel/inspector interaction,
keyboard focus, close/disposal cleanup, and no content hit-test leakage; narrow Top scrollbar thumb/track
dragging while adjacent empty chrome still moves the window;
Address `address-only`/`with-site-status` and Tabs
`tabs-only`/`with-new-tab` switching on horizontal and vertical flows,
including native Trust popup placement and New Tab insertion; ordinary-mode
Row/Column standard content padding alignment beside Tabs/Bookmarks/Downloads
at ordinary, narrow, high-DPI, and 200% text sizes;
window movement from every empty-space kind;
adopt/restore of an installed extension; style tokens under forced colors and
reduced motion; default Firefox Light/Dark design-token colors on owned
surfaces; minimum/default/maximum trigger hit testing and live hide/reveal
timings; multi-window pref observation; Left/Right/Bottom disable/re-enable
with open popups/focus; all four ADR-077 concurrency/clearance modes with the
new-tab exception; ADR-080 Firefox-floor and `allowCompactWindow` widths with a
lone-side exit corridor above 360 CSS px, full-width lone side only at and below
360 CSS px, dual-side split, full-width Bottom, fixed lane matching, auto-hide,
customize-sheet keyboard alternatives, 200% text, and accessibility fallbacks;
Top/Bottom horizontal Tabs and the other large widgets in direct, Center,
Padding, and Expanded placements; all light-source combinations; native status
capsule under theme/forced-colors/DPI; layout reset restoring native placements; and
Escape/focus restoration while a widget popup is also held. Implementation/
source evidence is in `docs/research/firefox-153-customize-mode.md`,
`plans/006-customize-mode.md`,
`plans/009-composable-widget-layout.md`, and
`plans/010-customize-mode-drag-ux.md`, and
`plans/011-floating-widget-inspector.md`, and
`plans/013-configurable-panel-dodge-and-horizontal-features.md`, and
`plans/015-narrow-window-four-panel-ui-ux.md`.

### 6.10 Four-panel context menus — focused automation complete, real Firefox pending

Validate each top/left/right/bottom panel from pointer right-click and from a
focused control with the Context Menu key or Shift+F10:

- top exposes Firefox Settings;
- neutral configured-tab-side content exposes New Tab while a tab row retains
  Firefox's complete translated native menu;
- neutral configured-bookmark-side content exposes Manage Bookmarks while a
  bookmark/folder row retains its bounded item actions;
- bottom exposes Firefox Downloads and keeps the surface held until the native
  popup closes;
- capability-backed common actions expose Customize Fennevia, Customize
  Firefox Toolbar, and Show Original Firefox Toolbar without placeholder
  entries;
- role/menuitem semantics, first-item focus, Arrow Up/Down, Home/End, Escape,
  keyboard-origin positioning, focus restoration, frame clamping, descendant
  propagation ownership without parent interception, pointer exit retaining
  both menu and working-panel holds, outside pointer/window-blur close, surface
  hide, focused-item blur before pointer teardown, and component disposal;
- exactly one existing per-edge popup hold is active while a project menu is
  open, and no document/window listener or hold survives close/failure/disposal;
- no fixed action leaks a URL, title, bookmark GUID, download detail, native
  node, or private-window state to DOM attributes, persistence, or diagnostics.

Focused source-contract, localization-parity, bridge failure, state, and
cleanup tests pass. Real Firefox 153.0.4/154 placement, translated-label,
original-chrome suppression, native Downloads/Library ownership,
normal/second/private-window, forced-colors, high-DPI, and disposal rows are
**not run**, not passed. Evidence: ADR-055 and
`docs/research/firefox-153-154-panel-context-actions.md`.

### 6.11 Hidden-toolbox native popup and security-notification policy — focused automation complete, owner-observed AMO fallback, remaining real Firefox pending

ADR-056 adds relationship-based proxy coverage; ADR-057 adds the security-owner
exception and direct translation widget path:

- a translation panel whose `anchorNode` is the collapsed
  `#translations-button` stays Firefox-owned and moves to the fixed Fennevia
  proxy without setting `data-fennevia-native-ui-revealed`;
- the lazy `window.PopupNotifications` getter is not eagerly read; once Firefox
  materializes the owner, the original `_getVisibleAnchorElement` callback runs
  first and substitutes the fixed proxy only for a healthy hidden-toolbox
  anchor;
- the shared `#notification-popup` pre-anchored this way keeps original chrome
  hidden in the focused healthy-route fixture, never calls `moveToAnchor` after
  `popupshown`, and cleans its tracked hold on close so install/permission and
  other notification families retain one original anti-clickjacking timing
  cycle;
- the owner-observed Firefox 154 AMO path currently reveals complete original
  chrome; this is the accepted fail-open presentation, and AMO-specific
  suppression is not a completion requirement while Firefox's prompt and
  security timing remain usable;
- an absent, incompatible, or ineffective pre-anchor reveals complete Firefox
  chrome, and disposal before/after owner materialization restores the exact
  lazy getter or callback;
- a placeable `show-translate` widget delegates to
  `FullPageTranslationsPanel.open(event)`, preserves the initiating event,
  keeps the exact `#full-page-translations-panel` route alive across Firefox's
  fire-and-forget private open promise until the lazy panel is shown, restores
  the owner method, and degrades as one optional capability;
- an unrelated built-in toolbox panel proves that the behavior does not depend
  on translation/install IDs;
- one-turn deferral after `popupshown` lets an existing toolbar-widget bridge
  move to its exact clicked project host first, and the generic proxy does not
  overwrite it;
- token-listed, already-Fennevia-anchored, tooltip, tab-preview,
  `nopreventnavboxhide`, content, sidebar, suspended, and deliberately revealed
  native-toolbar paths keep their existing behavior;
- missing or ineffective `moveToAnchor()` reveals the complete Firefox chrome;
  a thrown call records `FENNEVIA_NATIVE_UI_POPUP_PROXY_FAILED`, suspends
  hiding, and enters per-window fail-open;
- exact proxy ID/parent/marker/style health, pending/proxied privacy-safe counts,
  hide/suspension/unload timer cleanup, popup cleanup, and idempotent disposal.

Except for the owner-observed Firefox 154 AMO native-chrome fallback, real
Firefox 153.0.4/154 placement, focus, arrow direction, close behavior, and
security-delay checks for automatic translation and the placeable widget;
extension install/progress/
confirmation/failure; WebExtension permission; location/media/notification/
password/WebAuthn prompts; bookmark/page-action panels; narrow/maximized/
fullscreen/high-DPI windows; second/private windows; and injected move failure
are **not run**, not passed. Evidence: ADR-056, ADR-057,
`docs/research/firefox-153-154-native-popup-proxy.md`, and
`docs/research/firefox-153-154-install-notification-and-translations-widget.md`.

## 7. Native-UI activation matrix — validated for #15

No earlier issue may claim this gate.

Before activation, create a reviewed inventory for every hidden native selector
or capability with:

- current Firefox owner and source path;
- custom replacement;
- retained native access path;
- failure behavior;
- test evidence.

Validate:

- active rest shows only web content inside the browser client area;
- all four Fennevia surfaces remain hidden at rest;
- no custom or hidden native surface reserves permanent layout;
- top/left/right/bottom reveal independently;
- clearing `data-fennevia-active` restores native UI immediately without
  restart or Svelte;
- #37 native handoff temporarily reveals and focuses the native Urlbar while
  active, and returning from it restores the intended content-only state;
- trust/identity/certificate, protections, permission, extension, bookmark,
  translation, zoom, overflow, and prompt-anchor paths remain reachable;
- safe start prevents activation;
- emergency fallback works with no surface open and with each surface
  open/focused;
- missing entry, bundle, CSS, activation CSS, host, controller, command path,
  Places/Downloads callback, or bridge capability clears/prevents active state;
- native app menu and retained overflow paths;
- extension actions and installation prompts;
- bookmarks Library and management;
- Downloads management, notification, and safety;
- permission, authentication, certificate, file picker, notification, find bar,
  and dialog UI;
- ADR-090 known tab/content/window dialogs and unsaved-tab close must retain
  hidden resting native chrome, visible native accept/cancel buttons, and
  suppressed custom surfaces while open; either outcome must resume the shell
  without a stale native focus hold. Intentional native access, unknown modal
  fallback, and failures still reveal native UI;
- browser fullscreen, DOM fullscreen, customize mode, DevTools, Browser Toolbox,
  and OS window controls;
- hard disable and uninstall from a broken active package.

Do not hide a broad parent when an uncovered descendant or action would become
unreachable.

ADR-032 and
`docs/research/firefox-153-content-only-activation.md` contain the completed
owner/replacement/fallback inventory for #15. The ordinary real-Firefox harness
for that historical validation checked exact five-rule CSS, collapsed resting native owners, retained rendered
caption controls, compact HTTPS/ETP status, full native Urlbar owner reveal and
release, native Downloads popup hold, native History sidebar hold, real
customize enter/exit, real browser fullscreen, DOM-fullscreen suspension,
native modal stacking, narrow/short move/resize, maximize/minimize/restore,
normal/second/private isolation, emergency fallback, partial activation CSS
failure in an independent window, and Browser Console cleanliness. The Browser
Toolbox variant repeated ownership and namespace inspection while active. The
current ADR-064 extension has nine rules and the pending manual matrix in
section 6.7; the earlier result must not be treated as evidence for the changed
toolbar/caption implementation.

## 8. Recovery design

### 8.1 Health and activation

The current per-window sequence is:

```text
created -> mounted -> healthy -> active
                 \-> failed
any live state -> disposed
```

Production activation requires all of the following health checks.

- exact frame identity and placement;
- ordered top/left/right/bottom hosts plus the final address-overlay host;
- five XHTML mount targets and XHTML structural/frontend mask nodes, with SVG
  limited to reviewed project-authored `svg[data-fennevia-icon]` exception
  subtrees;
- five frontend roots;
- attached parsed project CSS;
- edge reveal controller;
- initialized bookmarks state and a successful first bounded page, regardless
  of whether its singleton widget is currently placed. A change during that
  read must queue a refresh without invalidating the first result. Stale or
  failed refreshes must release orphaned descendants;
- a ready PUBLIC/PRIVATE Downloads list view regardless of Downloads-status
  placement;
- a valid Urlbar-coverage snapshot, one owner-state observer, and native
  `openLocation()` handoff capability;
- a valid Urlbar-suggestions snapshot, required input/controller/shared-manager
  and execution capabilities, and one project combobox/listbox;
- a valid browser-tools snapshot, all fixed native-panel/tool actions, and
  host-anchored popup placement plus synchronous original-toolbar reveal
  capability;
- a valid window-controls snapshot and every currently placed project window-
  control instance;
- a strict recursively rendered four-root layout, exact instance ids and
  container orientations, optional-edge enabled/empty state, and one Customize
  widget in an enabled edge;
- exact Firefox native target/titlebar ownership, an attached exact activation
  style with ten parsed rules, and synchronous native Urlbar reveal capability;
- environment/suspension handling;
- privileged emergency handler;
- every declared required capability;
- a literal successful health result before the finite deadline.

The initializer then calls `lifecycle.activate()` exactly once. Its active
marker is the durable state that enables NativeUi hiding. ADR-050 may collapse
the same toolbox surfaces before `active` through a process-scoped author
sheet; that sheet is not a substitute for the health gate. A failed activation
enters the same fail-open disposal path, which also stops the pending-hide
selector by setting `data-fennevia-failed` or clearing the window.

If any step fails:

1. remove or never set `data-fennevia-active`;
2. abort pending initialization;
3. unmount every created frontend root;
4. dispose bridge contexts and feature subscriptions;
5. clear edge holds and timers;
6. remove style and frame descendants;
7. report the privacy-safe first causal phase/stack;
8. leave core native Firefox UI unchanged. The ADR-050 startup sheet stops
   matching when `failed` or `suspended` is set, and otherwise self-expires at
   2,000 ms even if JavaScript never runs again. A failed window keeps only
   `data-fennevia-failed` after lifecycle disposal so the process-scoped sheet
   cannot rematch and restart its animation; the marker contains no data and
   disappears with that browser document.

### 8.1.1 First-paint native hide

ADR-050 registers `StartupNativeHide.css` as a process `AUTHOR_SHEET` when the
runtime starts, before delayed-startup window work. The sheet applies only to
`navigator:browser` `browser.xhtml` roots and only while `active`, `failed`,
and `native-ui-suspended` are absent. Empty `100%` keyframes restore Firefox
cascade values after 2,000 ms. Hosts, bridges, and Svelte stay on delayed
startup.

Until `WindowShell` registers `Ctrl+Alt+Shift+F12`, the CSS deadline is the
fail-open path for a hung privileged runtime. Safe start and Firefox safe mode
never import the runtime, so the sheet is never registered.

| Check                                                                             | Current result                                                                        |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Unit/static register, unregister, timeout lock, fail-open selectors               | Implemented                                                                           |
| Real Firefox cold-start native toolbox flash                                      | `not run`                                                                             |
| Real Firefox CSS 2 s watchdog restore of toolbox geometry                         | `not run`                                                                             |
| Real Firefox Windows pre-XUL skeleton with the pref disabled                      | `not run`                                                                             |
| Real Firefox safe-start / broken AutoConfig still shows native chrome immediately | `not run` for this sheet; historical safe-start evidence remains in the health record |

Evidence: `docs/research/firefox-153-startup-native-hide.md`.

### 8.2 Emergency fallback

The Windows binding is:

```text
Ctrl+Alt+Shift+F12
```

It is registered directly on the browser chrome window in the capture and
Mozilla system event groups. It must not depend on:

- Svelte;
- a component;
- application state;
- a feature bridge;
- project CSS;
- a visible custom control.

Triggering it clears active state first and disposes only that window's project
lifecycle.

### 8.3 Safe start

AutoConfig checks Firefox safe mode and:

```text
fennevia.safeStart = true
```

before `UChrm`, manifest registration, project URI resolution, or module import.
A broken runtime module therefore cannot prevent safe start.

Run the recovery wrapper:

```powershell
pwsh -NoProfile -File .\tests\firefox-shell-recovery.Tests.ps1 `
  -FirefoxPath '<FIREFOX_PROGRAM>\firefox.exe' `
  -ProfilePath '<FENNEVIA_DEV_PROFILE>'
```

When the preference is injected through `user.js`, Firefox persists it into the
profile preference store. Restore the original `user.js`, explicitly return the
preference to `false`, cold start, and verify no stale safe-start state remains.

### 8.4 Ownership repair, hard disable, and uninstall

1. Close all Firefox and Browser Toolbox processes using the selected targets.
2. If exactly one ownership side survives, choose one explicit recovery path:
   preview `Repair` with the exact recorded package source to reconstruct the
   missing side, or preview package-independent `Uninstall` to remove only
   survivor-proven content. Repair must reject partial residue, source mismatch,
   or unmarked targets; one-sided uninstall must reject missing-side metadata or
   any modified still-present owned file.
3. After repair or when a complete pair already exists, preview `Disable`
   against explicit program/profile paths.
4. Run `Disable`; the AutoConfig preference is moved even when the runtime entry
   is broken.
5. Cold start and confirm native UI with no Fennevia startup record.
6. Preview and run ownership-manifest-based `Uninstall`; repeat the one-sided
   path with the old package unavailable and with a deliberately modified owned
   file to prove safe success and fail-closed rejection.
7. Cold start stock Firefox and confirm no Fennevia record, manifest error, or
   owned residue.
8. Use startup-cache cleanup only when an observed stale-code symptom remains.

See `docs/installation.md` for exact commands and interrupted-operation recovery.

## 9. Diagnostic tools

### Browser Console

Use it for:

- AutoConfig and manifest registration;
- privileged import failures;
- process/window lifecycle;
- bridge capability and action failures;
- frontend registration/mount/unmount;
- edge-controller and feature failures;
- recovery and cleanup.

Normal records use stable prefixes:

```text
[Fennevia bootstrap]
[Fennevia runtime]
[Fennevia window]
[Fennevia bridge]
[Fennevia shell]
```

Do not log page titles, complete URLs, search/address text, bookmark contents,
download filenames/URLs/paths, profile paths, or private browsing data.

### Browser Toolbox

Use it to verify:

- exact frame, edge-host, and address-overlay placement;
- XHTML structural namespaces (including packaged-resource mask spans) and SVG
  only below reviewed project icon exception roots;
- project/native ownership boundary;
- root state attributes;
- hidden-at-rest geometry;
- trigger hit regions;
- focus and accessible roles/states;
- corner/collision behavior;
- computed glass and fallback styles;
- retained native UI;
- prompt/dialog/notification stacking;
- complete cleanup.

### Development-only failure injection

Installed production artifacts expose no preference or global that selects a
failure mode. Unit constructors and owned mutation wrappers may inject controlled
failure. Every wrapper must restore exact committed bytes in `finally` and
verify the restored hash.

Do not create a production `window.FenneviaDebug` dependency. A future read-only
development diagnostic API requires a separate review and must remain
privacy-safe and absent from production artifacts.

## 10. Failure-injection catalogue

Maintain controlled tests for:

- missing/malformed manifest;
- missing/throwing privileged entry;
- duplicate bootstrap;
- window initialization race/close;
- changed host insertion point;
- partial frame/edge host attach;
- missing top, left, right, bottom, or address-overlay target;
- frontend registration/mount/unmount failure. The [mount tests](../tests/mount-shell.test.mjs)
  and [frame host tests](../tests/shell-hosts.test.mjs) inject failures during
  setup. Check that listeners and observers detach and later cleanup failures
  leave the original setup error intact;
- missing/invalid frame CSS;
- edge-controller construction/hold/timer/corner/disposal failure;
- health false and timeout;
- missing base bridge capability;
- missing tabs/navigation/address/Urlbar-coverage/Urlbar-suggestions/Places/
  Downloads capability;
- malformed/stale/foreign snapshots and IDs;
- Urlbar query/result/start/pick failure, empty replacement batch, late
  callback, foreign result token, or controller-restore failure;
- feature component failure;
- disposal during a pending hide, focus/popup hold, navigation event, address
  submission, Urlbar provider query/result/native handoff, Places query/
  observer callback, or Downloads callback;
- emergency fallback while Svelte is absent or visually broken.

Each case must produce a fixed privacy-safe first causal record, clean partial
work, and retain or restore native UI.

## 11. Profile reset and startup cache

Reset only the marker-owned disposable profile after every related Firefox and
Browser Toolbox process is closed:

```powershell
pwsh -NoProfile -File .\scripts\firefox-dev.ps1 Remove -WhatIf
pwsh -NoProfile -File .\scripts\firefox-dev.ps1 Remove -Force
pwsh -NoProfile -File .\scripts\firefox-dev.ps1 Initialize
```

The helper rejects broad paths, registered profiles, reparse points, missing
ownership markers, and active processes.

Do not clear Firefox startup cache routinely. First:

1. verify source/generated/package hashes;
2. verify the selected installed targets;
3. close all target processes;
4. reproduce one cold start;
5. restore or remove exact project files;
6. cold start again.

Only if stale behavior persists with verified files should the operator use
Firefox's **Clear startup cache** action in `about:support`, then record exact
before/after evidence.

Firefox 153.0.4 milestone tests did not require routine startup-cache clearing.

## 12. Real Firefox harnesses

Use these modes one at a time on a fresh, marker-owned installed pair.

```powershell
bun --no-install --no-env-file ./tests/firefox-window-lifecycle.mjs `
  --firefox $firefox --profile $profile --tab-drag-pass-probe
bun --no-install --no-env-file ./tests/firefox-window-lifecycle.mjs `
  --firefox $firefox --profile $profile --extension-action-probe
```

The first uses two browser windows and synthetic drag events. The target
receives no drop, terminal leave or drag end. After the source ends the
gesture, check that the target loses its preview and transparent receiver,
then select and reorder its tabs. Also pass the pointer across another
window with a physical mouse when available.

The second requires an unset layout preference and a collapsed bookmarks
toolbar. It installs five temporary local browser actions without permissions
or remote content. Two are pinned to Fennevia's Top surface, two stay in the
Unified Extensions list and one goes on the collapsed bookmarks toolbar so
Firefox moves it into the overflow section of that list.

Check that each trusted test click delivers one native command. A pinned
popup must open on its own button. Both list sections must open a visible
popup on the puzzle button after the list closes. Check new-tab and
badge-only actions through both Top and the list, plus button and modifier
data including Shift-click on Top. Confirm that removal restores the layout
and tabs. The test loads no personal extensions. Test-specific Firefox
widget state stays in the disposable profile.

The focused `--native-dialog-probe` mode exercises native tab/content/window
confirmations and actual beforeunload tab close, each with accept and cancel.
It checks native button availability, unchanged hidden-toolbox layout, custom
surface suppression, results, and clean restoration. It requests an ignored
unhandled-prompt policy and BiDi session capability so Marionette does not
autoaccept beforeunload; commands still use the existing Marionette client.
Only synthetic fixture tabs are created. The test temporarily sets
`dom.require_user_interaction_for_beforeunload=false` in the marker-owned
profile and restores the prior user-value state in `finally`; security-button
delays are awaited. Only fixture cleanup may skip a second beforeunload prompt.
A random console marker identifies bounded fixed stages and boolean evidence;
no prompt text, titles, URLs, input, or window-global hook is recorded. Nothing
is installed into production. Run with the panel-style command below, replacing
`--panel-style-probe` with `--native-dialog-probe`. Evidence and remaining
physical/theme/accessibility checks: `docs/research/firefox-157-native-dialogs.md`.

The focused `--background-panel-probe` mode uses a second marker-owned browser
window for real foreground/background activation and synthetic pointer events
on all four panels. It checks delayed background hide, foreground geometry
noise protection, ordinary in-window exits, unchanged activation, and bounded
capture/target/bubble observations. Each run has a random session marker and
returns only fixed phases, edge names, event phase numbers, and booleans.
Listeners and the fixture window are removed in `finally`; no probe is added
to the installed package. This does not simulate another application's OS
window or replace the physical mouse/taskbar checks above. Run it using the
same `--firefox` and `--profile` arguments as the panel-style command below,
replacing `--panel-style-probe` with `--background-panel-probe`.

The focused `--panel-style-probe` mode reproduces the Firefox 157 Nova alpha
regression and checks the installed production backgrounds in light/dark
Fennevia schemes, customized opacity/color, translucent native color tokens,
and missing tokens. It touches only the marker-owned test preference and
project frame, restores both in `finally`, and returns fixed case names, alpha
numbers, build metadata, and a cleanup boolean. It does not capture page pixels
or replace OS forced-colors/reduced-transparency and built-in-theme visual
validation. Before/after results and remaining 157 checks are in
`docs/research/firefox-157-compatibility.md`.

```powershell
bun --no-install --no-env-file .\tests\firefox-window-lifecycle.mjs `
  --firefox '<FIREFOX_PROGRAM>\firefox.exe' `
  --profile '<FENNEVIA_DEV_PROFILE>' `
  --panel-style-probe
```

The `--ui-controls-probe` mode decodes the fixed shell, Trust and pinned widget
resources in Firefox, checks the translated built-in tiles in the default
palette and verifies the actual paused-state glyph in the Downloads fixture.
Use a clean en-US release profile with no custom layout. The separate
`--native-widgets-probe` mode requires a fresh installed disposable profile
with `browser.mini-window.enabled`, `browser.toolbars.tab-groups.enabled` and
`browser.fireButton.enabled` set to true before startup in that fixture only.
Exercise native selection and panel cancellation without confirming deletion.
Never change these rollout preferences in the product or a normal profile.
Check other locales, keyboard operation, the private-window exclusion and
actual replacement-window behavior separately.

The current integration harnesses include:

```powershell
bun --no-install --no-env-file .\tests\firefox-window-lifecycle.mjs `
  --firefox '<FIREFOX_PROGRAM>\firefox.exe' `
  --profile '<FENNEVIA_DEV_PROFILE>'

bun --no-install --no-env-file .\tests\firefox-window-lifecycle.mjs `
  --firefox '<FIREFOX_PROGRAM>\firefox.exe' `
  --profile '<FENNEVIA_DEV_PROFILE>' `
  --browser-toolbox

bun --no-install --no-env-file .\tests\firefox-window-lifecycle.mjs `
  --firefox '<FIREFOX_PROGRAM>\firefox.exe' `
  --profile '<FENNEVIA_DEV_PROFILE>' `
  --performance-baseline

# Run only while this marker-owned installation is hard-disabled.
bun --no-install --no-env-file .\tests\firefox-window-lifecycle.mjs `
  --firefox '<FIREFOX_PROGRAM>\firefox.exe' `
  --profile '<FENNEVIA_DEV_PROFILE>' `
  --performance-stock-baseline

bun --no-install --no-env-file .\tests\firefox-window-lifecycle.mjs `
  --firefox '<FIREFOX_PROGRAM>\firefox.exe' `
  --profile '<FENNEVIA_DEV_PROFILE>' `
  --urlbar-provider-probe

bun --no-install --no-env-file .\tests\firefox-window-lifecycle.mjs `
  --firefox '<FIREFOX_PROGRAM>\firefox.exe' `
  --profile '<FENNEVIA_DEV_PROFILE>' `
  --urlbar-suggestions-probe

pwsh -NoProfile -File .\tests\firefox-frontend-recovery.Tests.ps1 `
  -FirefoxPath '<FIREFOX_PROGRAM>\firefox.exe' `
  -ProfilePath '<FENNEVIA_DEV_PROFILE>'

pwsh -NoProfile -File .\tests\firefox-bridge-recovery.Tests.ps1 `
  -FirefoxPath '<FIREFOX_PROGRAM>\firefox.exe' `
  -ProfilePath '<FENNEVIA_DEV_PROFILE>'

pwsh -NoProfile -File .\tests\firefox-session-restore.ps1 `
  -FirefoxPath '<FIREFOX_PROGRAM>\firefox.exe' `
  -ProfilePath '<FENNEVIA_DEV_PROFILE>'
```

The explicit performance mode records only numeric aggregates: spawn-to-active
milliseconds, total Firefox-process CPU/memory deltas across a five-second idle
window, four-edge reveal p50/p95/max, and before/after values for five complete
normal-window lifecycle cycles. It discards process/window IDs, origins, URIs,
titles, threads, and all browsing-derived fields. Repeat it three times on the
same hardware and apply the investigation thresholds in
`docs/firefox-update-workflow.md`; it is not a noisy CI pass/fail benchmark.

The stock-control performance mode is diagnostic rather than a routine matrix
row. Use it when an enabled idle threshold triggers: run three cold starts on
the same copied Firefox and profile while the installer is hard-disabled, then
restore Enable in a `finally` path. It validates the disabled ownership state,
native UI, zero Fennevia records, and zero project hosts before returning only
the same aggregate idle fields. It does not claim that the retained package is
an uninstalled stock tree.

The two Urlbar modes are focused compatibility checks. The provider mode proves
the selected shared-manager contract without constructing native rows. The
suggestions mode proves the built project combobox and one fixed internal direct
result through Firefox execution. Neither mode logs query/result text or
substitutes for the provider, private-window, accessibility, or release matrix
in §6.4.1.

The bridge recovery command includes a dedicated
`FENNEVIA_FIREFOX_BOOKMARKS_CAPABILITY_MISSING` and
`FENNEVIA_FIREFOX_DOWNLOADS_CAPABILITY_MISSING` run plus
`FENNEVIA_FIREFOX_URLBAR_COVERAGE_CAPABILITY_MISSING`. The ordinary lifecycle
command contains bookmark, Downloads, and Urlbar state fixture matrices; no
separate profile mutation command is required. The same harness accepts
`--expect-disabled` after an exact package `Disable` action and verifies native
UI, zero project hosts, and zero Fennevia records before re-enable.

Each bridge failure fixture wraps the exact hash-validated installed production
factory and overrides only the target capability assertion. All non-target
exports come from a temporary sibling copy of that same artifact, which the
wrapper removes after exact restoration. This prevents unrelated bridge API
growth from turning a capability test into an early import or adapter failure.

The SessionStore wrapper is a test-only four-process-boundary transaction:

1. `prepare` creates four fixed local fixtures including a background
   split pair inside one group, snapshots seven allowlisted
   preference user-value states, and performs a normal Firefox shutdown;
2. `verify` starts a new process, waits for Firefox's all-windows-restored
   promise, settles any physical-cursor edge reveal through the ordinary
   window-leave/Escape paths, compares native and Fennevia order/selection/
   pinning, group membership, split positions and active state, verifies
   the exact lazy pending set before interaction, and
   exercises the supported address-overlay-to-native-Urlbar reveal/release
   handoff;
3. `fail-open` temporarily removes the exact hash-validated installed frontend
   bundle, starts another process, verifies zero project hosts and a usable
   native restored session, activates a split and checks both panes load, then restores the
   prior selection and bundle bytes;
4. `cleanup` restores one ungrouped, unsplit `about:blank` tab and every prior preference state,
   exits normally, and removes the transaction marker only after process exit.

An existing `.fennevia-session-restore-rehearsal.json` marker blocks `prepare`.
After an interrupted manual phase, first ensure the package-managed
`ShellApp.js` exactly matches `package-manifest.json`, close every Firefox
process, and run only the cleanup phase:

```powershell
bun --no-install --no-env-file .\tests\firefox-window-lifecycle.mjs `
  --firefox '<FIREFOX_PROGRAM>\firefox.exe' `
  --profile '<FENNEVIA_DEV_PROFILE>' `
  --session-restore cleanup
```

Do not delete the marker by hand or start another prepare run. If exact bundle
restoration cannot be established, stop and use the package ownership/repair
procedure before touching the session fixture. Evidence contains only fixed
fixture IDs, enums, booleans, and counts; it excludes URLs, titles, raw session
state, local paths, and native objects.

Use only harnesses that exist on the current branch. When a future issue adds a
feature-specific harness, document its exact target validation, mutation scope,
restoration path, and sensitive-output policy.

The lifecycle harness sets `MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1` only for
its marker-validated Firefox child, alongside the Marionette test launch
flag. No global environment change or installed preference is required.

## 13. Evidence index

| Milestone                      | Evidence                                                      |
| ------------------------------ | ------------------------------------------------------------- |
| Development profile            | `docs/development-setup.md`                                   |
| Bootstrap                      | `docs/research/firefox-153-bootstrap.md`                      |
| Identity migration             | `docs/research/fennevia-identity-migration.md`                |
| Installer lifecycle            | `docs/research/fennevia-installer-validation.md`              |
| Window lifecycle               | `docs/research/firefox-153-window-lifecycle.md`               |
| Initial XHTML hosts            | `docs/research/firefox-153-shell-hosts.md`                    |
| Health and recovery            | `docs/research/firefox-153-shell-health-recovery.md`          |
| Svelte build                   | `docs/research/firefox-153-svelte-build.md`                   |
| Firefox boundary               | `docs/research/firefox-153-bridge-boundary.md`                |
| Tabs bridge                    | `docs/research/firefox-153-tabs-bridge.md`                    |
| Tab UI                         | `docs/research/firefox-153-tab-strip.md`                      |
| Four-edge frame                | `docs/research/firefox-153-four-edge-shell.md`                |
| Default chrome design tokens   | `docs/research/firefox-153-design-tokens.md`                  |
| Top navigation                 | `docs/research/firefox-153-navigation-controls.md`            |
| Address launcher and popup     | `docs/research/firefox-153-address-popup.md`                  |
| Urlbar coverage                | `docs/research/firefox-153-urlbar-coverage.md`                |
| Native Urlbar suggestions      | `docs/research/firefox-153-154-native-urlbar-suggestions.md`  |
| Default-right bookmarks        | `docs/research/firefox-153-bookmarks-surface.md`              |
| Bottom-edge downloads          | `docs/research/firefox-153-downloads-surface.md`              |
| Content-only activation        | `docs/research/firefox-153-content-only-activation.md`        |
| First-paint native hide        | `docs/research/firefox-153-startup-native-hide.md`            |
| MVP hardening/update rehearsal | `docs/research/firefox-153-mvp-hardening-update-rehearsal.md` |
| Persisted session restore      | `docs/research/firefox-153-session-restore-rehearsal.md`      |
| Release packaging/distribution | `docs/research/fennevia-release-packaging.md`                 |

Those records describe the exact milestone tested. Current production state is
summarized in README, the master plan, the shell roadmap, architecture, issue
#1, and the package manifest.

## 14. Result-reporting rules

For ordinary changes and personal prereleases, report the checks performed
and material gaps. For full qualification, mark each row `pass`, `fail`,
`blocked` or `not run` and provide the following details.

- environment and project commit;
- exact command/action;
- expected result;
- observed result;
- privacy-safe log or screenshot reference;
- cleanup/restoration result;
- known limitation.

Do not:

- convert “not run” into a check mark;
- infer real Firefox success from pure tests;
- claim a platform or Firefox version not tested;
- claim native-UI activation, performance, or Firefox-version compatibility
  beyond the exact recorded evidence;
- claim a feature placeholder is a completed feature;
- paste sensitive values into shared evidence.

### Firefox 157 launcher and narrow-panel regressions (ADR-091)

In the marker-owned lifecycle harness, `--ui-controls-probe` checks weighted
download progress, unknown size, pause, zero, full, and completed states; the
localized button description; disabled bookmark action opacity; all three
configured window controls at both extremes of a narrow Top scroller; and
horizontal reachability inside each side panel's overflowing Row. The Row-alignment regression also
checks controls at the start, middle, and end of a custom padded Row in Top,
Left, and Right: same-parent membership, matching vertical centers, visible
bounds, pointer hit testing, and movement of the other widgets when scrolled.
All temporary layout preferences,
owned DOM/style fixtures, and synthetic Downloads list entries are restored.
The fixture does not start a network transfer or log download metadata.

ADR-094 additionally checks both side edges at 240px/360px, nested
Padding/Column/Row, and an optional local redacted layout export. Horizontal
scrolling must leave the outer Column, address, and Tabs stationary. A bounded
Column and the regular-tab partition must scroll vertically independently.
Customize drag fixtures exercise local Row/Column autoscroll, insertion-index
compensation after scrolling, center-stop, and drag-end cleanup. DOM drag
events are synthetic; actual OS thumb/track input and adjacent empty-space
window dragging remain separate manual release checks. Evidence:
`docs/research/firefox-157-scoped-container-scroll.md`.

Release interaction checks additionally cover customization entry/exit without
duplicate controls, moving window controls to other panels or nested containers,
control-group wrapping, retained custom Row/Column placement, keyboard focus
and native actions, native Downloads popup hold, PUBLIC/PRIVATE separation and
disposal. Pinned controls belong to their existing edge surface and must still
hide with that surface. Disabled bookmark
actions remain hidden off hover/focus; the selected row retains ordinary focus
and keyboard access after the open guard is released.

### Portable settings backup (ADR-093)

Run the settings transfer probe on a marker-owned Firefox copy and profile.

```powershell
bun --no-install --no-env-file ./tests/firefox-window-lifecycle.mjs `
  --firefox $firefox --profile $profile --settings-transfer-probe
```

It verifies the native picker constructor, then replaces only its selection
factory with a test fixture while exercising actual Customize buttons, bridge, local I/O,
preferences and native inventory. Cover export/no preference mutation, malformed
file rejection, preview-before-write, missing widget references, Cancel/Escape
and focus restoration, applying all settings, export round-trip, stale-preview
rejection, native-picker cancellation and restoration. Restore exact prior
preferences, picker registration and owned files in `finally`. Never return
paths, file contents or native widget identifiers in test evidence.

Unit checks additionally cover UTF-8/schema/size/version bounds, excluded native
controls, untrusted adoption, arbitrary XUL wrappers, explicit overwrite,
single-use preview tokens, missing capabilities, pending selection/read/write
disposal, preference and native placement rollback, and fatal rollback failure.

Full qualification additionally requires real OS open/save/cancel/overwrite dialogs,
read-only/unwritable destinations, locked preferences, second/private windows,
installed/missing extension adoption, keyboard and screen-reader announcements,
narrow/high-DPI/system-color layouts, and disposal while a picker is open.
Automated selection is not evidence that the OS picker GUI was exercised.
Record those rows individually and keep prior release waivers out of later work.
